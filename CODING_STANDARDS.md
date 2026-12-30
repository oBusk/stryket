# Coding standards

What a review has to judge. Anything a tool can check belongs in the linter instead.

- **A test measures what its name claims.** For each new or changed test, compare its name with what its assertions read. Measuring something else that should change along with it doesn't count.
- **A bug fix comes with a test that is red without the fix, and the pull request says that this was tried.** Look for the test in the diff, and for the statement in the pull request's description.
