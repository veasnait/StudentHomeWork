# Security Specification - Student Homework Portal

## Data Invariants
- A submission must be linked to a valid assignment.
- Only the student who submitted the work can delete/update it (if allowed).
- Teachers can create assignments.
- Students can see their own submissions.
- Teachers can see all submissions for their assignments.
- Only teachers can grade submissions.
- Users can only edit their own profile.

## The Dirty Dozen Payloads (Targeting Firestore Rules)
1. **Identity Spoofing**: Attempt to create a submission with another user's studentId.
2. **Privilege Escalation**: A student trying to create an assignment.
3. **Privilege Escalation**: A student trying to grade a submission.
4. **Data Injection**: Injecting a massive string into the `feedback` field.
5. **Unauthorized Read**: Student trying to list all submissions in the collection.
6. **Path Variable Poisoning**: Using a 2KB string as a `submissionId`.
7. **Bypassing Invariants**: Creating a submission without providing an `assignmentId`.
8. **Orphaned Writes**: Creating a submission for an assignment that doesn't exist.
9. **Immortality Test**: Attempting to change `submittedAt` on an existing submission.
10. **State Shortcut**: Student trying to set status to 'graded' on submission.
11. **PII Leak**: Unauthenticated user trying to read student email from `users` collection.
12. **Null Auth Attack**: Sending a write request without any authentication object.

## Test Cases (Expected Behavior)
- `get(/users/{myUid})` -> Success if myUid matches.
- `create(/submissions)` -> Success if assignment exists and studentId matches my auth.uid.
- `update(/submissions/{id})` -> Success if grader is teacher and only `grade`/`feedback` change.
- `list(/submissions)` -> Success only if query filters by `studentId == auth.uid`.
