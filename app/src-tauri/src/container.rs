// Runs Docker / Podman for the local instance manager.
//
// Why not the shell plugin's JS API: its scope can allow a program with a fixed argument list
// or with any arguments, nothing in between. `run` takes a variable list (env names, launch
// flags), so the scope had to be "any arguments", and anything able to run script in the
// window could then start any container, e.g. one that mounts the host's disk. These commands
// accept only the exact invocations MeiliOps makes: the Meilisearch image, `meiliops-*`
// containers and volumes, a loopback port, no host mounts.

use crate::process::{forward_events, Children, ProcEvent, ProcOutput};
use std::collections::HashMap;
use tauri::{ipc::Channel, AppHandle, Runtime, State};
use tauri_plugin_shell::ShellExt;

const IMAGE: &str = "docker.io/getmeili/meilisearch";

/// Where an engine's CLI may be: on PATH, or the usual macOS install paths (GUI apps there
/// don't get the shell PATH). The window names one of these, never a path.
fn program(name: &str) -> Result<&'static str, String> {
    Ok(match name {
        "docker" => "docker",
        "podman" => "podman",
        "docker-usr-local" => "/usr/local/bin/docker",
        "podman-usr-local" => "/usr/local/bin/podman",
        "docker-homebrew" => "/opt/homebrew/bin/docker",
        "podman-homebrew" => "/opt/homebrew/bin/podman",
        "podman-opt" => "/opt/podman/bin/podman",
        "docker-app" => "/Applications/Docker.app/Contents/Resources/bin/docker",
        _ => return Err(format!("unknown container engine: {name}")),
    })
}

fn word(s: &str, extra: &str) -> bool {
    !s.is_empty() && s.len() <= 128 && s.chars().all(|c| c.is_ascii_alphanumeric() || extra.contains(c))
}

/// `meiliops-<instance id>`: a container or volume MeiliOps made.
fn is_name(s: &str) -> bool {
    s.strip_prefix("meiliops-").is_some_and(|id| word(id, "_.-") && !id.starts_with(['.', '-']))
}

/// `docker.io/getmeili/meilisearch:v1.22.1`
fn is_image(s: &str) -> bool {
    s.strip_prefix(IMAGE).and_then(|t| t.strip_prefix(":v")).is_some_and(|v| word(v, ".-") && v.starts_with(|c: char| c.is_ascii_digit()))
}

/// `127.0.0.1:<port>:7700`: published on loopback only.
fn is_publish(s: &str) -> bool {
    s.strip_prefix("127.0.0.1:").and_then(|t| t.strip_suffix(":7700")).is_some_and(|p| p.parse::<u16>().is_ok_and(|p| p > 0))
}

fn is_env_name(s: &str) -> bool {
    word(s, "_") && !s.starts_with(|c: char| c.is_ascii_digit())
}

/// `run --rm --name N --label meiliops.instance=ID -p 127.0.0.1:P:7700 -v N:/meili_data
/// [-e NAME]... IMAGE /bin/meilisearch [flags for Meilisearch, inside the container]`
fn is_run(a: &[&str]) -> bool {
    let [
        "run", "--rm", "--name", name, "--label", label, "-p", publish, "-v", volume, rest @ ..,
    ] = a
    else {
        return false;
    };
    let id_ok = label.strip_prefix("meiliops.instance=").is_some_and(|id| name.strip_prefix("meiliops-") == Some(id));
    let vol_ok = volume.strip_suffix(":/meili_data").is_some_and(is_name);
    if !(is_name(name) && id_ok && is_publish(publish) && vol_ok) {
        return false;
    }
    let mut rest = rest;
    while let ["-e", env, tail @ ..] = rest {
        if !is_env_name(env) {
            return false;
        }
        rest = tail;
    }
    // Everything after the binary goes to Meilisearch in the container, not to the engine.
    matches!(rest, [image, "/bin/meilisearch", ..] if is_image(image))
}

/// The complete list of engine invocations MeiliOps makes (state/instances.ts).
fn allowed(args: &[String]) -> bool {
    let a: Vec<&str> = args.iter().map(String::as_str).collect();
    match a.as_slice() {
        ["--version"] | ["info", "--format", "{{json .}}"] => true,
        ["images", IMAGE, "--format", "{{.Tag}}"] => true,
        ["pull", image] | ["rmi", image] | ["run", "--rm", image, "/bin/meilisearch", "--help"] => is_image(image),
        ["volume", "ls", "--filter", "name=meiliops-", "--format", "{{.Name}}"] => true,
        ["volume", "rm", "-f", name] | ["rm", "-f", name] | ["stop", "-t", "10", name] | ["logs", "-f", "--tail", "200", name] => is_name(name),
        ["ps", "--filter", "label=meiliops.instance", "--format", "{{.Names}}"] => true,
        _ => is_run(&a),
    }
}

fn check(args: &[String]) -> Result<(), String> {
    if allowed(args) {
        Ok(())
    } else {
        Err(format!("this container command is not one MeiliOps runs: {}", args.first().map(String::as_str).unwrap_or("")))
    }
}

/// Run an engine command to completion.
#[tauri::command]
pub async fn engine_output<R: Runtime>(app: AppHandle<R>, program_name: String, args: Vec<String>) -> Result<ProcOutput, String> {
    check(&args)?;
    let out = app.shell().command(program(&program_name)?).args(args).output().await.map_err(|e| e.to_string())?;
    Ok(ProcOutput::new(out.status.code(), &out.stdout, &out.stderr))
}

/// Start an engine command and stream its output (`run`, `pull`, `logs -f`). Returns the pid;
/// stop it with `meili_kill`. `env` goes to the CLI, which passes on the names listed with `-e`.
#[tauri::command]
pub fn engine_spawn<R: Runtime>(
    app: AppHandle<R>,
    children: State<'_, Children>,
    program_name: String,
    args: Vec<String>,
    env: HashMap<String, String>,
    on_event: Channel<ProcEvent>,
) -> Result<u32, String> {
    check(&args)?;
    let (rx, child) = app.shell().command(program(&program_name)?).args(args).envs(env).spawn().map_err(|e| e.to_string())?;
    let pid = child.pid();
    children.insert(pid, child);
    forward_events(app, pid, rx, on_event);
    Ok(pid)
}

#[cfg(test)]
mod tests {
    use super::allowed;

    fn ok(args: &[&str]) -> bool {
        allowed(&args.iter().map(|s| s.to_string()).collect::<Vec<_>>())
    }

    const ID: &str = "0b9f6a52-3c1e-4d7a-9a51-6f2b8c0d1e2f";

    fn run(extra: &[&str]) -> Vec<String> {
        let name = format!("meiliops-{ID}");
        let mut v: Vec<String> = ["run", "--rm", "--name", &name, "--label", &format!("meiliops.instance={ID}"), "-p", "127.0.0.1:7700:7700", "-v", &format!("{name}:/meili_data")]
            .iter()
            .map(|s| s.to_string())
            .collect();
        v.extend(extra.iter().map(|s| s.to_string()));
        v
    }

    #[test]
    fn allows_what_meiliops_runs() {
        assert!(ok(&["--version"]));
        assert!(ok(&["info", "--format", "{{json .}}"]));
        assert!(ok(&["images", "docker.io/getmeili/meilisearch", "--format", "{{.Tag}}"]));
        assert!(ok(&["pull", "docker.io/getmeili/meilisearch:v1.22.1"]));
        assert!(ok(&["rmi", "docker.io/getmeili/meilisearch:v1.23.0-rc.1"]));
        assert!(ok(&["run", "--rm", "docker.io/getmeili/meilisearch:v1.22.1", "/bin/meilisearch", "--help"]));
        assert!(ok(&["volume", "rm", "-f", "meiliops-abc"]));
        assert!(ok(&["stop", "-t", "10", "meiliops-abc"]));
        assert!(ok(&["logs", "-f", "--tail", "200", "meiliops-abc"]));
        assert!(allowed(&run(&["docker.io/getmeili/meilisearch:v1.22.1", "/bin/meilisearch", "--db-path", "/meili_data/data.ms"])));
        assert!(allowed(&run(&["-e", "MEILI_MASTER_KEY", "-e", "MEILI_ENV", "docker.io/getmeili/meilisearch:v1.22.1", "/bin/meilisearch"])));
    }

    #[test]
    fn refuses_everything_else() {
        assert!(!ok(&[]));
        assert!(!ok(&["run", "--rm", "-v", "/:/host", "alpine", "sh"]));
        assert!(!ok(&["run", "--privileged", "docker.io/getmeili/meilisearch:v1.22.1"]));
        assert!(!ok(&["pull", "docker.io/evil/meilisearch:v1.22.1"]));
        assert!(!ok(&["pull", "docker.io/getmeili/meilisearch:v1.22.1@evil"]));
        assert!(!ok(&["rm", "-f", "someone-elses-container"]));
        assert!(!ok(&["volume", "rm", "-f", "meiliops-"]));
        assert!(!ok(&["volume", "rm", "-f", "meiliops---all"]));
        assert!(!ok(&["exec", "meiliops-abc", "sh"]));
        // Extra engine flags before the image, a host mount, another image, a public port.
        assert!(!allowed(&run(&["--privileged", "docker.io/getmeili/meilisearch:v1.22.1", "/bin/meilisearch"])));
        assert!(!allowed(&run(&["-v", "/:/host", "docker.io/getmeili/meilisearch:v1.22.1", "/bin/meilisearch"])));
        assert!(!allowed(&run(&["-e", "A=b", "docker.io/getmeili/meilisearch:v1.22.1", "/bin/meilisearch"])));
        assert!(!allowed(&run(&["alpine", "/bin/meilisearch"])));
        assert!(!allowed(&run(&["docker.io/getmeili/meilisearch:v1.22.1", "sh"])));
        let mut public = run(&["docker.io/getmeili/meilisearch:v1.22.1", "/bin/meilisearch"]);
        public[7] = "0.0.0.0:7700:7700".into();
        assert!(!allowed(&public));
        let mut mount = run(&["docker.io/getmeili/meilisearch:v1.22.1", "/bin/meilisearch"]);
        mount[9] = "/etc:/meili_data".into();
        assert!(!allowed(&mount));
    }
}
