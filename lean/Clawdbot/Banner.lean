namespace Clawdbot.Banner

def blocksBanner (arg : String) : Bool :=
  arg == "--json" ||
  arg == "--version" || arg == "-V" || arg == "-v" || arg.startsWith "--json="

def shouldEmit (alreadyEmitted tty : Bool) (args : List String) : Bool :=
  !alreadyEmitted && tty && !(args.any blocksBanner)

theorem nonTTY (seen : Bool) (args : List String) :
    shouldEmit seen false args = false := by cases seen <;> rfl

theorem noDuplicate (tty : Bool) (args : List String) :
    shouldEmit true tty args = false := by rfl

theorem noBannerWhenBlocked (seen tty : Bool) (args : List String)
    (h : args.any blocksBanner = true) : shouldEmit seen tty args = false := by
  simp [shouldEmit, h]

theorem showsOnFreshInteractive (args : List String)
    (h : args.any blocksBanner = false) : shouldEmit false true args = true := by
  simp [shouldEmit, h]

theorem jsonSuppresses : shouldEmit false true ["--json"] = false := by decide
theorem versionSuppresses : shouldEmit false true ["--version"] = false := by decide
theorem emptyInteractive : shouldEmit false true [] = true := by decide

end Clawdbot.Banner
