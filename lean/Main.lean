import Clawdbot.Banner

def main : List String → IO UInt32
  | seen :: tty :: args => do
    if !(["0", "1"].contains seen && ["0", "1"].contains tty) then
      IO.eprintln "expected two Boolean flags as 0 or 1"
      return 2
    IO.println (Clawdbot.Banner.shouldEmit (seen == "1") (tty == "1") args)
    return 0
  | _ => do
    IO.eprintln "usage: clawdbotBanner SEEN TTY [ARGS...]"
    return 2
