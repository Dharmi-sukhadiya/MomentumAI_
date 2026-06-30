# Security Specifications & Hardened Rule Assurances

## 1. Data Invariants

- **Ownership Integrity**: For all write, update, and read actions, the operations must strictly authenticate against `request.auth.uid`. A user can never read, modify, delete, or create records belonging to another user.
- **Identity Isolation**: User profiles and emails must remain secure. No general querying of users is permitted. Users can only fetch and update their own user profile.
- **State Locking**: Once a task or panic sprint reaches terminal completion parameters, security rules ensure structure and state integrity.
- **Immutable Timestamps**: Fields like `createdAt` cannot be altered on update.

## 2. The "Dirty Dozen" Threat Vectors

1. **Owner-Id Spoofing on Create**: An authenticated attacker attempts to create a deadline with `userId` of a victim user to inject high-priority false deadlines.
2. **Owner-Id Hijacking on Update**: An authenticated user attempts to modify an existing deadline they do not own by submitting an update to the document with a mutated `userId` pointer.
3. **Ghost Field Pollution (Shadow Updates)**: An attacker attempts to inject unapproved properties (e.g., administrative privilege fields) on their profile or tasks.
4. **Invalid Entity Schema Injection**: Attempting to create a task with incorrect properties (e.g., negative duration, malicious script payload inside title).
5. **PII Blanket Scrape**: Unauthenticated or general authenticated users attempting to run a general list scan on the `/users` collection to scrape email databases.
6. **Orphaned Panic Sprint Attachment**: Writing a panic sprint referencing a non-existent or un-owned deadline ID.
7. **Resource Exhaustion/ID Poisoning**: Injecting massive 2MB strings as custom document IDs to cause database performance degradation.
8. **Malicious Subtask Mutation**: Mutating a task's subtasks directly to bypass chronological completion ordering or AI advice.
9. **Timestamp Fabrication on Create**: Attempting to set `createdAt` back to 2010 to distort streak calculations.
10. **Timestamp Modification on Update**: Modifying the historical `createdAt` during a status change.
11. **Impersonated Coach Evaluation Injection**: Attempting to insert false coaching recommendations or smart suggestions for another user's workspace.
12. **Bypassing Panic Mode Status Integrity**: Modifying subtask status while locking the overall completion metrics when a panic sprint is active.
