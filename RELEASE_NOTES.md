# Kynetra Studio 0.3 preview

This Windows x64 installer includes the Kynetra application icon, native editing and view menus, window-size restoration, an installation-directory chooser and uninstaller. It connects to the Studio hosted at kynetra.in. The editing features available in the desktop app depend on the active website deployment.

Download Kynetra-Studio-Setup.exe and SHA256SUMS.txt from the same release. In PowerShell use `Get-FileHash .\Kynetra-Studio-Setup.exe -Algorithm SHA256` and compare the full digest. Run the installer and open Kynetra Studio from the Start menu. The installer is unsigned. A Windows launch test in CI is distinct from a physical-device installation.

See TESTING.md and FEATURE_TRACKER.md in this revision for the tested configurations and outstanding release gates.
