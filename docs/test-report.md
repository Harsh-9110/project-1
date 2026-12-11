# Test report

The recovered source was re-tested and its development phases were reconstructed transparently. The original Git objects were unavailable. Tests use a separate on-disk SQLite database per case.

| Phase | Local RED | Local GREEN | Local REFACTOR |
|---|---|---|---|
| Authentication | 1 failed, 4 errors | 5 passed | 5 passed |
| Events | 10 failed, 5 passed | 15 passed | 15 passed |
| Bookings | 14 failed, 15 passed | 29 passed | 29 passed |

Final local coverage: 242 statements, 1 missed, 99% rounded coverage; 29 passed in 6.04s.

GitHub independently reported failure for all three RED commits and success for the final backend REFACTOR:
- [Authentication RED](https://github.com/Harsh-9110/project-1/actions/runs/48730070585)
- [Events RED](https://github.com/Harsh-9110/project-1/actions/runs/48730397189)
- [Bookings RED](https://github.com/Harsh-9110/project-1/actions/runs/48730600269)
- [Final backend GREEN/REFACTOR](https://github.com/Harsh-9110/project-1/actions/runs/48730622985)
- [Frontend production build and backend suite: success](https://github.com/Harsh-9110/project-1/actions/runs/48731030010)

Backend coverage includes strict integer inputs, invalid seat additions, duplicate codes, role and ownership restrictions, past events, price snapshots, seat restoration, and simultaneous booking/cancellation requests.

The new browser suite checks account registration, filters, sold-out states, booking and cancellation, inventory restoration, organiser CRUD and mobile layout. Its outcomes and screenshots must be confirmed in [GitHub Actions](https://github.com/Harsh-9110/project-1/actions). No browser pass is claimed here before verification.
