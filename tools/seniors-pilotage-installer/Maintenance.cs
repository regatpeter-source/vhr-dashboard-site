using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Management;

internal static class Maintenance
{
    private sealed class OwnedProcess
    {
        internal int Id;
        internal string File;
    }

    private static int Main(string[] args)
    {
        if (args.Length != 2)
        {
            Console.Error.WriteLine("Usage: Maintenance-Pilotage --check|--stop|--install-framework chemin");
            return 1;
        }
        try
        {
            if (args[0] == "--install-framework")
            {
                using (Process setup = Process.Start(new ProcessStartInfo
                {
                    FileName = Path.GetFullPath(args[1]),
                    Arguments = "/passive /norestart",
                    UseShellExecute = true,
                    Verb = "runas"
                }))
                {
                    setup.WaitForExit();
                    return setup.ExitCode;
                }
            }
            if (args[0] != "--check" && args[0] != "--stop")
                throw new ArgumentException("Commande de maintenance inconnue.");

            string root = Path.GetFullPath(args[1]);
            string app = Path.Combine(root, "VHR Seniors Pilotage.exe");
            string node = Path.Combine(root, @"Pilotage\vendor\node.exe");
            var owned = new List<OwnedProcess>();
            using (var search = new ManagementObjectSearcher(
                "SELECT ProcessId, ExecutablePath FROM Win32_Process WHERE Name='VHR Seniors Pilotage.exe' OR Name='node.exe'"))
            using (var results = search.Get())
            {
                foreach (ManagementObject item in results)
                {
                    using (item)
                    {
                        string file = item["ExecutablePath"] as string;
                        if (String.IsNullOrEmpty(file))
                        {
                            Console.WriteLine("Processus inaccessible laisse intact : PID " + item["ProcessId"]);
                            continue;
                        }
                        if (String.Equals(file, app, StringComparison.OrdinalIgnoreCase)
                            || String.Equals(file, node, StringComparison.OrdinalIgnoreCase))
                            owned.Add(new OwnedProcess { Id = Convert.ToInt32(item["ProcessId"]), File = file });
                    }
                }
            }
            Console.WriteLine("Processus de cette installation : " + owned.Count);
            if (args[0] == "--check") return owned.Count == 0 ? 0 : 2;

            owned.Sort((left, right) => String.Equals(right.File, app, StringComparison.OrdinalIgnoreCase)
                .CompareTo(String.Equals(left.File, app, StringComparison.OrdinalIgnoreCase)));
            foreach (OwnedProcess item in owned)
            {
                Process process;
                try { process = Process.GetProcessById(item.Id); }
                catch (ArgumentException)
                {
                    Console.WriteLine("Processus deja termine : PID " + item.Id);
                    continue;
                }
                using (process)
                {
                    // Hold the handle and recheck the path before acting on a possibly recycled PID.
                    IntPtr handle = process.Handle;
                    if (process.HasExited) continue;
                    string actualPath = process.MainModule.FileName;
                    if (!String.Equals(actualPath, item.File, StringComparison.OrdinalIgnoreCase))
                        throw new InvalidOperationException("Le processus a change. Relancer la maintenance.");
                    if (!process.CloseMainWindow() || !process.WaitForExit(8000))
                    {
                        process.Kill();
                        if (!process.WaitForExit(8000))
                            throw new InvalidOperationException("Le processus ne s'est pas arrete : PID " + item.Id);
                    }
                }
            }
            return 0;
        }
        catch (Win32Exception error) { return Report(error); }
        catch (ManagementException error) { return Report(error); }
        catch (IOException error) { return Report(error); }
        catch (UnauthorizedAccessException error) { return Report(error); }
        catch (ArgumentException error) { return Report(error); }
        catch (InvalidOperationException error) { return Report(error); }
    }

    private static int Report(Exception error)
    {
        Console.Error.WriteLine("Maintenance impossible : " + error.Message);
        return 1;
    }
}
