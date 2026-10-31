package com.rootcause.server.diagnosis;

import java.util.List;

/**
 * Ready-made advice for the kinds of failure the engine can recognise. Every
 * kind has a quick fix (temporary), a proper fix (permanent) and a short list
 * of things to check, so the person can choose how deep to go. The commands are
 * examples to adapt, and none of them changes data or deletes anything.
 */
public final class SuggestionLibrary {

    private SuggestionLibrary() {
    }

    /** The kinds of failure the library knows about. */
    public enum Kind {
        DATABASE_DOWN, SERVER_UNREACHABLE, BACKEND_DOWN, WEBSITE_DOWN, APP_SILENT, APP_ERRORS, PORT_DOWN, GENERIC
    }

    public static List<Suggestion> forKind(Kind kind) {
        return switch (kind) {
            case DATABASE_DOWN -> List.of(
                    new Suggestion("quick", "Restart the database service", List.of(
                            "Make sure the machine has free disk space and memory first. A full disk is a common reason a database stops.",
                            "Then restart the database service."),
                            List.of("Linux: sudo systemctl restart postgresql",
                                    "Windows (PowerShell, as administrator): Restart-Service -Name 'postgresql*'",
                                    "Docker: docker restart <your-database-container>"),
                            "A restart brings it back for now, but whatever stopped it may happen again."),
                    new Suggestion("proper", "Find out why it stopped, then fix that", List.of(
                            "Read the database log from just before the failure time. It usually names the reason: out of disk, out of memory, a crash, or too many connections.",
                            "Fix that reason, for example free or add disk space, add memory, or lower the number of connections.",
                            "Make sure the database starts again by itself after a reboot, and consider a second copy (a replica) so one failure doesn't take everything down."),
                            List.of("Linux: sudo journalctl -u postgresql --since '30 minutes ago'",
                                    "Disk space (Linux): df -h"),
                            null),
                    new Suggestion("check", "Quick things to check", List.of(
                            "Is the machine the database runs on up and reachable? If the Server part is also failing, start there.",
                            "Did anyone change the database settings or firewall recently?",
                            "Is the port you entered the right one for this database?"),
                            List.of(), null));

            case SERVER_UNREACHABLE -> List.of(
                    new Suggestion("quick", "Check the machine is on, and restart it if it is stuck", List.of(
                            "Open your hosting provider's dashboard and check that the machine is running.",
                            "If it is stuck or not responding, restart it from the dashboard."),
                            List.of(), "A restart helps for now, but find out why it stopped answering."),
                    new Suggestion("proper", "Find out why it stopped answering", List.of(
                            "Check your provider's status page for an outage in your region.",
                            "Check whether firewall or security-group rules changed.",
                            "Look at CPU, memory and disk on the machine. An overloaded machine can stop answering.",
                            "For important services, set up an automatic restart or a second machine."),
                            List.of("Linux, once you can log in: uptime", "Linux: free -h", "Linux: df -h"), null),
                    new Suggestion("check", "Quick things to check", List.of(
                            "Is the address and port you entered correct, and open to the internet?",
                            "Can the computer running this monitor reach it? A problem on this side looks the same as the server being down."),
                            List.of(), null));

            case BACKEND_DOWN -> List.of(
                    new Suggestion("quick", "Restart the backend, or roll back the last release", List.of(
                            "If a new version was released just before this started, roll back to the previous version.",
                            "Otherwise restart the backend process."),
                            List.of("Linux (systemd): sudo systemctl restart <your-backend-service>",
                                    "Docker: docker restart <your-backend-container>",
                                    "Node (pm2): pm2 restart all"),
                            "A restart helps for now. If it keeps failing, look at the logs."),
                    new Suggestion("proper", "Fix the error that stopped it", List.of(
                            "Read the backend's log from the failure time and find the error or exception.",
                            "Fix that error, and add a test so it can't come back unnoticed.",
                            "Make it restart by itself if it crashes, and give it a health address that checks what it needs to work (for example the database)."),
                            List.of("Linux (systemd): sudo journalctl -u <your-backend-service> --since '30 minutes ago'"),
                            null),
                    new Suggestion("check", "Quick things to check", List.of(
                            "Does the health address you entered still exist after the latest release?",
                            "Is it out of memory? A backend that slowly uses more and more memory will eventually crash.",
                            "Are the things it depends on healthy? They are shown in the analysis above."),
                            List.of(), null));

            case WEBSITE_DOWN -> List.of(
                    new Suggestion("quick", "Check the website's hosting, then restart or redeploy", List.of(
                            "Open the website yourself and note any error code you see.",
                            "Restart the web server, or redeploy the site if it came from a recent release."),
                            List.of(), "This brings it back for now. Find the reason too."),
                    new Suggestion("proper", "Check the usual suspects", List.of(
                            "Check that the SSL certificate has not expired.",
                            "Check your domain's DNS settings.",
                            "If you use a hosting platform or CDN, check its status page.",
                            "Add a check after every release that opens the main page and looks for a known word, so a broken page is caught straight away."),
                            List.of(), null),
                    new Suggestion("check", "Quick things to check", List.of(
                            "Is the backend behind it healthy? If it is, the problem is probably in the website's own hosting.",
                            "Did the address or domain change recently?"),
                            List.of(), null));

            case APP_SILENT -> List.of(
                    new Suggestion("quick", "Check the app is running and can reach this server", List.of(
                            "Is the app, or the part of it that sends reports, running?",
                            "Can the machine the app runs on reach the report address? Try the PowerShell or curl example from the docs.",
                            "Was the API key regenerated, or the app disconnected? A new key replaces the old one straight away."),
                            List.of(), null),
                    new Suggestion("proper", "Make reporting reliable", List.of(
                            "Send a report every 30 to 60 seconds from a background job.",
                            "Log a message when a report cannot be sent, so you can see why.",
                            "Keep the API key in your app's settings, not in code that gets rebuilt."),
                            List.of(), null),
                    new Suggestion("check", "Quick things to check", List.of(
                            "Did the app crash or get restarted? Look at its logs.",
                            "Did the network or a firewall change on the machine the app runs on?"),
                            List.of(), null));

            case APP_ERRORS -> List.of(
                    new Suggestion("quick", "Look at what the app is failing on", List.of(
                            "Read the app's logs from the failure time and look for exceptions or error messages.",
                            "If a release went out just before this started, roll it back."),
                            List.of(), null),
                    new Suggestion("proper", "Fix the cause of the errors", List.of(
                            "Fix the bug or the failing dependency that the logs point to, and add a test for it.",
                            "Set up an alert on the error rate so you hear about it early next time."),
                            List.of(), null),
                    new Suggestion("check", "Quick things to check", List.of(
                            "Are the things the app depends on healthy? They are shown in the analysis above.",
                            "Did something change in the app's settings or keys?"),
                            List.of(), null));

            case PORT_DOWN -> List.of(
                    new Suggestion("quick", "Check that the service is running", List.of(
                            "Make sure the program that listens on this port is running, and start it if not.",
                            "Check that nothing else is using the port."),
                            List.of("Windows (PowerShell): Get-NetTCPConnection -LocalPort <port>",
                                    "Linux: ss -ltnp | grep <port>"),
                            null),
                    new Suggestion("proper", "Find out why it stopped listening", List.of(
                            "Read the logs of that program from the failure time.",
                            "Make sure it starts again automatically after a restart."),
                            List.of(), null),
                    new Suggestion("check", "Quick things to check", List.of(
                            "Is the address and port correct?",
                            "Did a firewall rule change?"),
                            List.of(), null));

            case GENERIC -> List.of(
                    new Suggestion("quick", "Check that it is running and reachable", List.of(
                            "Open its address yourself and see what you get.",
                            "Restart it if it is stuck."),
                            List.of(), null),
                    new Suggestion("proper", "Find the reason from its logs", List.of(
                            "Read its logs from the failure time and look for errors.",
                            "Fix the reason, and add monitoring on that thing so you hear about it early."),
                            List.of(), null),
                    new Suggestion("check", "Quick things to check", List.of(
                            "Did anything change just before it failed: a release, a setting, a certificate, a firewall rule?"),
                            List.of(), null));
        };
    }

    /** Extra advice when the machine itself was running out of CPU or memory around the failure. */
    public static List<Suggestion> machineOverloaded() {
        return List.of(
                new Suggestion("quick", "Free up the machine", List.of(
                        "Find the process using the most CPU or memory and restart or stop it if it is not needed.",
                        "If it is a cloud machine, temporarily move to a bigger size."),
                        List.of("Linux: top   (then press M for memory, P for CPU)",
                                "Windows (PowerShell): Get-Process | Sort-Object CPU -Descending | Select-Object -First 10"),
                        "This helps for now. A machine that runs out of resources will do it again under the same load."),
                new Suggestion("proper", "Fix what is using the resources", List.of(
                        "Look for a memory leak (use that only grows) or a job that runs too often.",
                        "Add limits or a bigger machine, and set up alerts before it reaches 90%."),
                        List.of(), null));
    }

    /** Extra advice when a part was getting slower and slower before it failed. */
    public static List<Suggestion> slowdown() {
        return List.of(
                new Suggestion("quick", "Relieve the pressure", List.of(
                        "Restart it to clear any stuck work, or temporarily give it more memory or CPU."),
                        List.of(), "This helps for now. A part that slows down before failing usually has a deeper cause."),
                new Suggestion("proper", "Find what is making it slow", List.of(
                        "Look for slow database queries and add the indexes they are missing.",
                        "Check for a memory leak: memory use that keeps growing until the process fails.",
                        "Add caching for work that is repeated.",
                        "Set up CPU and memory monitoring so you can see the pressure building."),
                        List.of(), null),
                new Suggestion("check", "Quick things to check", List.of(
                        "Was there a sudden increase in visitors?",
                        "Did a recent release change how much work each request does?"),
                        List.of(), null));
    }

    /** Advice when a part it depends on is not connected to monitoring, so it can't be ruled out. */
    public static Suggestion connectMissing(String names) {
        return new Suggestion("check", "Connect what can't be ruled out yet", List.of(
                names + " isn't connected to monitoring, so it can't be ruled in or out as the cause.",
                "Connect it (use \"Add a part\" on the project card) and the next analysis will be more certain."),
                List.of(), null);
    }
}
