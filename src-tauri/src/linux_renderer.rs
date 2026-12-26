/// Select default renderer settings without altering the user's environment.
/// Explicit WebKit/GTK environment variables are applied by the caller.
pub fn renderer_defaults(
    mode: &str,
    wsl: bool,
    wayland: bool,
    x11: bool,
    nvidia: bool,
) -> Vec<(&'static str, &'static str)> {
    let mut settings = Vec::new();
    match mode {
        "native" => return settings,
        "shm" => settings.push(("WEBKIT_DMABUF_RENDERER_FORCE_SHM", "1")),
        "legacy" => settings.push(("WEBKIT_DISABLE_DMABUF_RENDERER", "1")),
        "x11" => {
            if x11 {
                settings.push(("GDK_BACKEND", "x11"));
            }
        }
        _ => {
            // WSLg's virtual GPU differs from a real Linux desktop GPU.
            // XWayland is measurably more responsive on the WSL compatibility path.
            if wsl {
                if x11 {
                    settings.push(("GDK_BACKEND", "x11"));
                }
                settings.push(("WEBKIT_DISABLE_DMABUF_RENDERER", "1"));
            } else if wayland && nvidia {
                // Preserve the modern compositor; work around NVIDIA's
                // explicit synchronization path, not all GPU acceleration.
                settings.push(("__NV_DISABLE_EXPLICIT_SYNC", "1"));
                settings.push(("__GL_GSYNC_ALLOWED", "0"));
            }
        }
    }
    if !wayland && x11 && !settings.iter().any(|(key, _)| *key == "GDK_BACKEND") {
        settings.push(("GDK_BACKEND", "x11"));
    }
    settings
}
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn native_wayland_keeps_webkit_hardware_compositing() {
        let settings = renderer_defaults("auto", false, true, true, false);
        assert!(!settings
            .iter()
            .any(|(k, _)| *k == "WEBKIT_DISABLE_DMABUF_RENDERER"
                || *k == "WEBKIT_DISABLE_COMPOSITING_MODE"));
        assert!(!settings.iter().any(|(k, _)| *k == "GDK_BACKEND"));
    }

    #[test]
    fn native_nvidia_wayland_preserves_acceleration() {
        let settings = renderer_defaults("auto", false, true, true, true);
        assert!(settings.contains(&("__NV_DISABLE_EXPLICIT_SYNC", "1")));
        assert!(!settings
            .iter()
            .any(|(k, _)| *k == "WEBKIT_DISABLE_DMABUF_RENDERER"));
    }

    #[test]
    fn wsl_with_x11_uses_measured_compatibility_path() {
        let settings = renderer_defaults("auto", true, true, true, false);
        assert!(settings.contains(&("GDK_BACKEND", "x11")));
        assert!(settings.contains(&("WEBKIT_DISABLE_DMABUF_RENDERER", "1")));
    }

    #[test]
    fn shm_mode_keeps_renderer_enabled() {
        let settings = renderer_defaults("shm", false, true, true, false);
        assert!(settings.contains(&("WEBKIT_DMABUF_RENDERER_FORCE_SHM", "1")));
        assert!(!settings
            .iter()
            .any(|(k, _)| *k == "WEBKIT_DISABLE_DMABUF_RENDERER"));
    }

    #[test]
    fn native_mode_does_not_force_legacy_on_wsl() {
        let settings = renderer_defaults("native", true, true, true, false);
        assert!(settings.is_empty());
    }

    #[test]
    fn explicit_legacy_mode_is_available() {
        let settings = renderer_defaults("legacy", false, true, true, false);
        assert!(settings.contains(&("WEBKIT_DISABLE_DMABUF_RENDERER", "1")));
    }

    #[test]
    fn display_only_defaults_to_x11() {
        let settings = renderer_defaults("auto", false, false, true, false);
        assert!(settings.contains(&("GDK_BACKEND", "x11")));
    }
}
