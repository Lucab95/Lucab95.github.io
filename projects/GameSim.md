# GameSim · Multi-Agent RL in Repeated Games

**When two learning agents play the same game over and over, do they reach equilibrium, cooperate, or cycle forever?** This simulator lets you watch that happen.

GameSim was my MSc AI research project (Maastricht University). It pits **multi-agent reinforcement learning** algorithms against each other in classic game-theory settings. It also studies what happens when agents are **forced to repeat actions**, a simple model of commitment or habit.

## Games

| Game | Type | What it tests |
|---|---|---|
| **Matching Pennies** | zero-sum, mixed equilibrium only | Can learners find the 50/50 Nash strategy or do they oscillate? |
| **Prisoner's Dilemma** | general-sum | Defection vs. emergent cooperation |
| **Prisoner's Dilemma vs Tit-for-Tat** | learner vs fixed strategy | Can an RL agent learn to exploit or cooperate with TfT? |
| **Beer Game** | supply chain, 2 tiers | Bullwhip effect with retailer and factory as SARSA agents |

## Algorithms

- **WoLF-PHC** (*Win or Learn Fast*): a policy hill-climber that learns cautiously when winning and quickly when losing, which pushes it to converge in self-play.
- **Nash-Q**: Q-learning over joint actions. It updates toward the Nash equilibrium of each stage game, solved with `nashpy`.
- **SARSA**: on-policy TD learning, used for the Beer Game agents.
- Baselines: **Tit-for-Tat** and a **Random** agent.

## Forced repeated actions

The core experiment. `repeated_action_type` controls how agents are made to repeat themselves:

| Mode | Behaviour |
|---|---|
| `1` | No forcing (baseline) |
| `2` | Each chosen action is repeated *n* times, *n* ~ Poisson |
| `3` | When agents play `forced_action`, it is locked in for `repeat_m_times` steps with probability `lambda_value` |

## Run it

```bash
git clone https://github.com/Lucab95/GameSim.git
cd GameSim
pip install numpy scipy matplotlib nashpy pandas
```

| Script | Simulation |
|---|---|
| `python Game.py` | Matching Pennies / Prisoner's Dilemma with WoLF or Nash-Q |
| `python PDGame.py` | Prisoner's Dilemma: Tit-for-Tat vs Random (set `FIRST` to swap roles) |
| `python BeerGame.py` | Two-tier Beer Game with SARSA agents |

Configure `Game.py` through `config.py`:

```python
"game":    "MP" | "PD"          # which game
"method":  "WoLF" | "NashQ"     # learning algorithm
"periods": 10000                # number of repetitions
"repeated_action_type": 1 | 2 | 3
"forced_action": [0, 1]         # for type 3
"lambda_value": 0.3             # for type 3
"repeat_m_times": 5             # for type 3
```

Policy evolution is plotted with matplotlib (see `resultH.jpg` and `resultT.jpg` for examples).

## Files

```
Game.py / config.py     main simulator + settings
WoLF.py, NashQ.py       learning algorithms
SarsaBeer.py, BeerGame.py   supply-chain simulation
TitForTat.py, RandomAgent.py, PDGame.py   baseline strategies
distribution.py         Poisson sampling for forced repetitions
```
