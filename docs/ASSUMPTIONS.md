# Assumptions & Open Questions

1. **Single MongoDB Atlas Cluster**: Three separate logical databases (`bharatstack_main`, `bharatstack_logs`, `bharatstack_provider`) provide strict logical isolation for the hackathon while keeping Atlas setup simple. Production deployments should use separate Atlas DB users/roles per database.
2. **Original `seed_app` preservation**: The Python + SQLite fixture in `seed_app/` is kept immutable as the source of truth for repeatable migration; active runtime file copies live in `server/runtime_copies/`.
3. **Node 24 built-in `node:sqlite`**: Used directly in `scripts/migrateSeed.js` to avoid native C++ compilation issues on Windows while preserving 100% SQLite compatibility.
4. **Simulated provider outage**: Setting `SIMULATE_PROVIDER_OUTAGE=true` in `.env` allows demonstrating honest communication failure and retry queuing.
5. **Simulated clock**: Retention demonstrations use an offset persisted in `bharatstack_main.systemSettings` so real system clocks are never disturbed.
