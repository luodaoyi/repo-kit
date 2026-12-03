use std::process::Command;

#[test]
fn repository_guard() -> Result<(), Box<dyn std::error::Error>> {
    let output = Command::new("node")
        .arg("scripts/checks/check-all.mjs")
        .output()?;
    assert!(
        output.status.success(),
        "repository guard failed: {}\n{}",
        String::from_utf8_lossy(&output.stdout),
        String::from_utf8_lossy(&output.stderr)
    );
    Ok(())
}
