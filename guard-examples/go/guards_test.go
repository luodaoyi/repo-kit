package guards

import (
	"os/exec"
	"testing"
)

func TestRepositoryGuard(t *testing.T) {
	command := exec.Command("node", "scripts/checks/check-all.mjs")
	output, err := command.CombinedOutput()
	if err != nil {
		t.Fatalf("repository guard failed: %v\n%s", err, output)
	}
}
