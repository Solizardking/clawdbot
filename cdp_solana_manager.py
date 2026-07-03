"""
CDP Solana Account Manager
Full-featured Solana account management using Coinbase Developer Platform SDK
Documentation: https://docs.cdp.coinbase.com/llms.txt
"""

import time
import base64
import asyncio
import os
from pathlib import Path
from typing import Optional
from cdp import CdpClient
from dotenv import load_dotenv
from solana.rpc.api import Client as SolanaClient
from solana.rpc.types import TxOpts
from solders.pubkey import Pubkey as PublicKey
from solders.system_program import TransferParams, transfer
from solders.message import Message

load_dotenv()


def load_pem_key():
    """Load private key from PEM file"""
    pem_path = Path(__file__).parent / "cdp_private_key.pem"
    if pem_path.exists():
        return pem_path.read_text()
    return None


def get_cdp_client():
    """Initialize CDP client with credentials"""
    api_key_id = os.getenv("CDP_API_KEY_ID")
    api_key_secret = load_pem_key() or os.getenv("CDP_API_KEY_SECRET")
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

    return CdpClient(
        api_key_id=api_key_id,
        api_key_secret=api_key_secret,
        wallet_secret=wallet_secret
    )


# Initialize clients
cdp = get_cdp_client()
connection = SolanaClient("https://api.devnet.solana.com")


class CDPSolanaManager:
    """Manager class for CDP Solana account operations"""

    def __init__(self):
        self.cdp = cdp
        self.connection = connection

    # ============================================
    # Account Management
    # ============================================

    async def create_account(self, name: Optional[str] = None) -> dict:
        """
        Create a new Solana account

        Args:
            name: Optional unique name for the account (2-36 chars, alphanumeric + hyphens)

        Returns:
            Account object with address and metadata
        """
        if name:
            account = await self.cdp.solana.create_account(name=name)
        else:
            account = await self.cdp.solana.create_account()

        print(f"Created Solana account: {account.address}")
        if hasattr(account, 'name') and account.name:
            print(f"Account name: {account.name}")

        return account

    async def get_account(self, address: str) -> dict:
        """
        Get a Solana account by its address

        Args:
            address: Base58 encoded Solana address

        Returns:
            Account object with address, name, policies, timestamps
        """
        account = await self.cdp.solana.get_account(address)
        print(f"Retrieved account: {account.address}")
        return account

    async def list_accounts(self) -> list:
        """
        List all Solana accounts in the CDP project

        Returns:
            List of account objects
        """
        accounts = await self.cdp.solana.list_accounts()
        print(f"Found {len(accounts)} Solana accounts")
        for acc in accounts:
            print(f"  - {acc.address}")
        return accounts

    # ============================================
    # Faucet Operations
    # ============================================

    async def request_faucet(self, address: str, token: str = "sol") -> dict:
        """
        Request funds from the Solana devnet faucet

        Args:
            address: Solana address to fund
            token: Token to request ("sol" for native SOL)

        Returns:
            Transaction signature response
        """
        response = await self.cdp.solana.request_faucet(address, token=token)
        print(f"Faucet request sent: https://explorer.solana.com/tx/{response.transaction_signature}?cluster=devnet")
        return response

    # ============================================
    # Balance Operations
    # ============================================

    async def get_balance(self, address: str) -> int:
        """
        Get SOL balance for an address

        Args:
            address: Solana address

        Returns:
            Balance in lamports
        """
        balance_resp = self.connection.get_balance(PublicKey.from_string(address))
        balance = balance_resp.value
        print(f"Balance: {balance / 1e9} SOL ({balance} lamports)")
        return balance

    async def wait_for_balance(self, address: str, min_balance: int = 1, max_attempts: int = 30) -> int:
        """
        Wait for an account to be funded

        Args:
            address: Solana address
            min_balance: Minimum balance to wait for (in lamports)
            max_attempts: Maximum polling attempts

        Returns:
            Final balance in lamports
        """
        balance = 0
        attempts = 0

        while balance < min_balance and attempts < max_attempts:
            balance_resp = self.connection.get_balance(PublicKey.from_string(address))
            balance = balance_resp.value
            if balance < min_balance:
                print(f"Waiting for funds... (attempt {attempts + 1}/{max_attempts})")
                time.sleep(1)
                attempts += 1
            else:
                print(f"Account funded with {balance / 1e9} SOL ({balance} lamports)")

        if balance < min_balance:
            raise ValueError(f"Account not funded after {max_attempts} attempts")

        return balance

    # ============================================
    # Transaction Operations
    # ============================================

    async def sign_transaction(self, address: str, transaction: str) -> dict:
        """
        Sign a Solana transaction using CDP

        Args:
            address: Signer address
            transaction: Base64 encoded transaction

        Returns:
            Signed transaction response
        """
        response = await self.cdp.solana.sign_transaction(address, transaction=transaction)
        return response

    async def send_sol(
        self,
        from_address: str,
        to_address: str,
        lamports: int = 1000
    ) -> str:
        """
        Send SOL from one account to another

        Args:
            from_address: Sender address
            to_address: Recipient address
            lamports: Amount in lamports (default: 1000 = 0.000001 SOL)

        Returns:
            Transaction signature
        """
        from_pubkey = PublicKey.from_string(from_address)
        to_pubkey = PublicKey.from_string(to_address)

        # Get latest blockhash
        blockhash_resp = self.connection.get_latest_blockhash()
        blockhash = blockhash_resp.value.blockhash

        # Create transfer instruction
        transfer_params = TransferParams(
            from_pubkey=from_pubkey,
            to_pubkey=to_pubkey,
            lamports=lamports,
        )
        transfer_instr = transfer(transfer_params)

        # Build message
        message = Message.new_with_blockhash(
            [transfer_instr],
            from_pubkey,
            blockhash,
        )

        # Create transaction envelope with signature space
        sig_count = bytes([1])  # 1 signature
        empty_sig = bytes([0] * 64)  # Empty signature placeholder
        message_bytes = bytes(message)
        tx_bytes = sig_count + empty_sig + message_bytes

        # Encode to base64 for CDP API
        serialized_tx = base64.b64encode(tx_bytes).decode("utf-8")

        # Sign with CDP
        print(f"Signing transaction...")
        signed_tx_response = await self.cdp.solana.sign_transaction(
            from_address,
            transaction=serialized_tx,
        )

        # Decode and send
        decoded_signed_tx = base64.b64decode(signed_tx_response.signed_transaction)

        print("Sending transaction...")
        tx_resp = self.connection.send_raw_transaction(
            decoded_signed_tx,
            opts=TxOpts(skip_preflight=False, preflight_commitment="processed"),
        )
        signature = tx_resp.value

        # Wait for confirmation
        print("Waiting for confirmation...")
        confirmation = self.connection.confirm_transaction(signature, commitment="processed")

        if hasattr(confirmation, "err") and confirmation.err:
            raise ValueError(f"Transaction failed: {confirmation.err}")

        print(f"Transaction confirmed: https://explorer.solana.com/tx/{signature}?cluster=devnet")
        return str(signature)

    async def sign_message(self, address: str, message: str) -> dict:
        """
        Sign a message using CDP

        Args:
            address: Signer address
            message: Message to sign (will be base64 encoded)

        Returns:
            Signed message response
        """
        encoded_message = base64.b64encode(message.encode()).decode("utf-8")
        response = await self.cdp.solana.sign_message(address, message=encoded_message)
        print(f"Message signed successfully")
        return response

    # ============================================
    # Token Balance Operations (via CDP API)
    # ============================================

    async def get_token_balances(self, address: str, network: str = "solana-devnet") -> list:
        """
        Get all token balances for an address using CDP API

        Args:
            address: Solana address
            network: Network identifier (solana-devnet or solana)

        Returns:
            List of token balances
        """
        # Note: This uses the CDP token balance API
        balances = await self.cdp.solana.list_token_balances(address, network=network)
        print(f"Token balances for {address}:")
        for balance in balances:
            print(f"  - {balance.token.symbol}: {balance.amount}")
        return balances

    async def close(self):
        """Close the CDP client connection"""
        await self.cdp.close()


# ============================================
# Example Usage
# ============================================

async def demo_full_workflow():
    """Demonstrate full CDP Solana workflow"""
    manager = CDPSolanaManager()

    try:
        print("\n" + "="*50)
        print("CDP Solana Account Manager Demo")
        print("="*50 + "\n")

        # 1. Create a new account
        print("[1] Creating new Solana account...")
        account = await manager.create_account()
        address = account.address

        # 2. Get account details
        print(f"\n[2] Retrieving account details...")
        account_info = await manager.get_account(address)

        # 3. Request faucet funds
        print(f"\n[3] Requesting devnet SOL from faucet...")
        await manager.request_faucet(address)

        # 4. Wait for balance
        print(f"\n[4] Waiting for funds to arrive...")
        await manager.wait_for_balance(address)

        # 5. Check balance
        print(f"\n[5] Checking balance...")
        balance = await manager.get_balance(address)

        # 6. Send a test transaction
        print(f"\n[6] Sending test transaction...")
        recipient = "EeVPcnRE1mhcY85wAh3uPJG1uFiTNya9dCJjNUPABXzo"
        tx_sig = await manager.send_sol(address, recipient, lamports=1000)

        # 7. Check final balance
        print(f"\n[7] Checking final balance...")
        final_balance = await manager.get_balance(address)

        print("\n" + "="*50)
        print("Demo Complete!")
        print(f"Account: {address}")
        print(f"Final Balance: {final_balance / 1e9} SOL")
        print("="*50 + "\n")

    finally:
        await manager.close()


async def demo_create_and_fund():
    """Simple demo: create account and fund it"""
    manager = CDPSolanaManager()

    try:
        account = await manager.create_account()
        await manager.request_faucet(account.address)
        await manager.wait_for_balance(account.address)

        print(f"\nAccount ready: {account.address}")
        print(f"View on explorer: https://explorer.solana.com/address/{account.address}?cluster=devnet")

    finally:
        await manager.close()


async def demo_list_accounts():
    """List all CDP Solana accounts"""
    manager = CDPSolanaManager()

    try:
        accounts = await manager.list_accounts()
        return accounts
    finally:
        await manager.close()


# Main entry point
if __name__ == "__main__":
    import sys

    if len(sys.argv) > 1:
        command = sys.argv[1]
        if command == "full":
            asyncio.run(demo_full_workflow())
        elif command == "create":
            asyncio.run(demo_create_and_fund())
        elif command == "list":
            asyncio.run(demo_list_accounts())
        else:
            print(f"Unknown command: {command}")
            print("Usage: python cdp_solana_manager.py [full|create|list]")
    else:
        # Default: run full workflow
        asyncio.run(demo_full_workflow())
