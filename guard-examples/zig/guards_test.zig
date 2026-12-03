const std = @import("std");

// Run the shared policy so native tests cannot drift from the CI checks.
test "repository guard" {
    const result = try std.process.run(std.testing.allocator, std.testing.io, .{
        .argv = &.{ "node", "scripts/checks/check-all.mjs" },
    });
    defer std.testing.allocator.free(result.stdout);
    defer std.testing.allocator.free(result.stderr);

    switch (result.term) {
        .exited => |code| {
            if (code != 0) {
                std.debug.print("{s}\n{s}\n", .{ result.stdout, result.stderr });
                return error.RepositoryGuardFailed;
            }
        },
        else => return error.RepositoryGuardTerminated,
    }
}
