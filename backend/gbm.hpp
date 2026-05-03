#pragma once
#include <random>
#include <cmath>
#include <cstdint>

// ─────────────────────────────────────────────────────────────
//  Geometric Brownian Motion (GBM) price simulator
//  Mirrors engine/src/simulator/gbm.rs
//
//  Formula: dS = S * (μ - ½σ²)dt + σ√dt * Z,   Z ~ N(0,1)
//  (log-normal process — same math as Black-Scholes)
// ─────────────────────────────────────────────────────────────

class GbmSimulator {
public:
    double price;
    double drift;
    double volatility;
    double dt;              // time step in years

    GbmSimulator(double initial_price, double drift_, double volatility_, double dt_seconds)
        : price(initial_price), drift(drift_), volatility(volatility_)
        , dt(dt_seconds / (252.0 * 6.5 * 3600.0))
        , normal_(0.0, 1.0)
    {}

    /// Step forward by one dt. Returns the new price.
    double step(std::mt19937_64& rng) {
        double z                  = normal_(rng);
        double drift_component    = (drift - 0.5 * volatility * volatility) * dt;
        double diffusion_component = volatility * std::sqrt(dt) * z;
        price *= std::exp(drift_component + diffusion_component);
        price  = std::max(price, 0.01);          // clamp
        return price;
    }

    /// Price as integer in cents (price × 100, rounded).
    uint64_t price_as_int() const {
        return static_cast<uint64_t>(std::round(price * 100.0));
    }

private:
    std::normal_distribution<double> normal_;
};