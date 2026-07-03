import time
import base64
import asyncio
import os
from pathlib import Path
from cdp import CdpClient
from dotenv import load_dotenv
from solana.rpc.api import Client as SolanaClient
from solana.rpc.types import TxOpts
from solders.pubkey import Pubkey as PublicKey
from solders.system_program import TransferParams, transfer
from solders.message import Message

load_dotenv()

# Load private key from PEM file
def load_pem_key():
    pem_path = Path(__file__).parent / "cdp_private_key.pem"
    if pem_path.exists():
        return pem_path.read_text()
    return None

# Initialize CDP client with credentials
api_key_id = os.getenv("CDP_API_KEY_ID")
# Prioritize environment variable (base64 Ed25519 format) over PEM file
api_key_secret = os.getenv("CDP_API_KEY_SECRET") or load_pem_key()
wallet_secret = os.getenv("CDP_WALLET_SECRET")

if not api_key_id or not api_key_secret:
    raise ValueError("""
Missing CDP credentials. Please ensure you have:
1. CDP_API_KEY_ID in your .env file
2. Either:
   - A cdp_private_key.pem file with your EC private key, OR
   - CDP_API_KEY_SECRET in your .env file

Get your credentials from: https://portal.cdp.coinbase.com/projects/api-keys
""")

cdp = CdpClient(
    api_key_id=api_key_id,
    api_key_secret=api_key_secret,
    wallet_secret=wallet_secret
)

# Network configuration - defaults to mainnet
CDP_NETWORK = os.getenv("CDP_NETWORK", "solana-mainnet")
RPC_URL = os.getenv("CDP_RPC_URL", "https://api.mainnet-beta.solana.com")

# For devnet testing, set CDP_NETWORK=solana-devnet in .env
if CDP_NETWORK == "solana-devnet":
    RPC_URL = os.getenv("CDP_RPC_URL", "https://api.devnet.solana.com")

connection = SolanaClient(RPC_URL)
print(f"Using network: {CDP_NETWORK} ({RPC_URL})")


async def create_sol_account():
    account = await cdp.solana.create_account()
    print(f"Created account: {account.address}")
    return account


async def request_faucet(address: str):
    """Request faucet funds - ONLY works on devnet"""
    if CDP_NETWORK != "solana-devnet":
        raise ValueError(f"Faucet only works on devnet. Current network: {CDP_NETWORK}")
    await cdp.solana.request_faucet(
        address,
        token="sol"
    )


async def wait_for_balance(address: str):
    balance = 0
    max_attempts = 30
    attempts = 0

    while balance == 0 and attempts < max_attempts:
        balance_resp = connection.get_balance(PublicKey.from_string(address))
        balance = balance_resp.value
        if balance == 0:
            print("Waiting for funds...")
            time.sleep(1)
            attempts += 1
        else:
            print(f"Account funded with {balance / 1e9} SOL ({balance} lamports)")

    if balance == 0:
        raise ValueError("Account not funded after multiple attempts")


async def send_transaction(address: str):
    # Amount of lamports to send (default: 1000 = 0.000001 SOL)
    lamports_to_send = 1000
    from_address = PublicKey.from_string(address)
    to_address = PublicKey.from_string("EeVPcnRE1mhcY85wAh3uPJG1uFiTNya9dCJjNUPABXzo")

    blockhash_resp = connection.get_latest_blockhash()
    blockhash = blockhash_resp.value.blockhash

    transfer_params = TransferParams(
        from_pubkey=from_address,
        to_pubkey=to_address,
        lamports=lamports_to_send,
    )
    transfer_instr = transfer(transfer_params)

    message = Message.new_with_blockhash(
        [transfer_instr],
        from_address,
        blockhash,
    )

    # Create a transaction envelope with signature space
    sig_count = bytes([1])  # 1 byte for signature count (1)
    empty_sig = bytes([0] * 64)  # 64 bytes of zeros for the empty signature
    message_bytes = bytes(message)  # Get the serialized message bytes

    # Concatenate to form the transaction bytes
    tx_bytes = sig_count + empty_sig + message_bytes

    # Encode to base64 used by CDP API
    serialized_tx = base64.b64encode(tx_bytes).decode("utf-8")

    signed_tx_response = await cdp.solana.sign_transaction(
        address,
        transaction=serialized_tx,
    )

    # Decode the signed transaction from base64
    decoded_signed_tx = base64.b64decode(signed_tx_response.signed_transaction)

    print("Sending transaction...")
    tx_resp = connection.send_raw_transaction(
        decoded_signed_tx,
        opts=TxOpts(skip_preflight=False, preflight_commitment="processed"),
    )
    signature = tx_resp.value

    print("Waiting for transaction to be confirmed...")
    confirmation = connection.confirm_transaction(signature, commitment="processed")

    if hasattr(confirmation, "err") and confirmation.err:
        raise ValueError(f"Transaction failed: {confirmation.err}")

    # Explorer URL varies by network
    if CDP_NETWORK == "solana-devnet":
        print(f"Sent SOL: https://explorer.solana.com/tx/{signature}?cluster=devnet")
    else:
        print(f"Sent SOL: https://explorer.solana.com/tx/{signature}")


async def main():
    account = await create_sol_account()

    if CDP_NETWORK == "solana-devnet":
        # Devnet: use faucet for test funds
        print("Requesting faucet funds (devnet only)...")
        await request_faucet(account.address)
        await wait_for_balance(account.address)
        await send_transaction(account.address)
    else:
        # Mainnet: account created, but needs manual funding
        print(f"\n✅ CDP Account created on MAINNET: {account.address}")
        print("⚠️  To use this account, send SOL to it from an external wallet.")
        print("   Faucet is NOT available on mainnet.")

    await cdp.close()

asyncio.run(main())
