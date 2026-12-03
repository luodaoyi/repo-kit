---
name: lessons-review
description: Review the third occurrence of a failure pattern and record a verified, reusable lesson without speculative rules.
---

# Lessons review

Use this skill on the third occurrence of the same failure pattern, or when
explicitly asked to review repeated failures. Three unrelated errors do not
establish a recurring pattern.

## Review

1. Stop repeating the unsuccessful approach and identify the three occurrences.
2. Read repository instructions and existing LESSONS.md entries.
3. Collect reproducible evidence for each occurrence and distinguish facts from
   hypotheses. If evidence is missing, report that limit rather than inventing it.
4. Find the shared cause and inspect the affected callers or workflow steps.
5. Choose the smallest correction that addresses that cause within the current
   authorization. Request approval if the correction would expand scope.
6. Run the relevant existing check and record its actual result.

## Record

Only add or update a lesson once its cause and preventive action are supported
by evidence. Use Trigger, Evidence, Cause, Rule, Verification, and Scope fields
in LESSONS.md. Update a matching lesson rather than adding a duplicate.

Keep transient logs, personal data, credentials, and unverified theories out of
the lesson. If the cause remains unknown, report the open question and the next
bounded diagnostic step; do not turn uncertainty into a permanent rule.

## Hand off

Summarize the repeated pattern, verified correction, checks run, and any remaining
uncertainty. A written lesson does not prove that a fix passed its checks.
