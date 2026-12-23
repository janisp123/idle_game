# Recruit equipment prices

A smith charge buys one step on one piece. Read the column for the **new** quality. The Poor column is the price of crossing from the previous grade's Masterwork. Non-grade Poor is a missing armour piece. The starting weapon is already owned.

| Grade | Level | Poor | Common | Fine | Masterwork | Total to equip one fighter through Masterwork |
|---|---:|---:|---:|---:|---:|---:|
| Non-grade | 1 | 3 | 3 | 4 | 8 | 87 |
| F | 5 | 10 | 12 | 14 | 16 | 347 |
| E | 10 | 20 | 24 | 28 | 32 | 867 |
| D | 17 | 40 | 48 | 56 | 64 | 1,907 |
| C | 25 | 80 | 96 | 112 | 128 | 3,987 |
| B | 33 | 200 | 260 | 340 | 440 | 10,187 |
| A | 40 | 1,000 | 1,400 | 2,000 | 2,800 | 46,187 |
| S | 50 | 4,000 | 6,000 | 9,000 | 13,500 | 208,687 |

The old rule subtracted two rounded percentages of single-fighter equipment values. D Masterwork to C Poor cost 885 per item but A Masterwork to S Poor cost 135. The [automatic smith](../../site/play/battle-group.mjs) now looks up the next legal step. The quote, automatic payment and receipt share this price. Neither quality nor changing class can skip a step. The fighting and mastery requirements still apply.

With five D Masterwork pieces on one eligible fighter and 482 coins, all five can enter C for 400, leaving 82. The next step costs 96. Two pieces like the original pair now cost 160 together instead of 1,770. Each C entry costs about 17 same-grade Arena wins before bonuses and rounding. S Masterwork alone takes about 1,043 S wins per piece at the base rate. These are scale comparisons, not promises about elapsed time. Opponents, grade changes, losses and other purchases all matter.

From a new recruit roster through S Masterwork at all seven positions, one active path per fighter costs 1,460,809 coins, including 28 initial armour pieces. Existing gear has no retroactive refund, charge or downgrade. A previously earned balance still pays for eligible new purchases automatically. Old receipts keep their original price. Matching equipment still carries across classes on the same fighter. Legacy groups and the values used to construct opponents keep the original price table. Reverting the quote code affects future purchases only.

Run `node --test tools/test_recruit_prices.mjs tools/test_coin_history.mjs tools/test_recruitment.mjs tools/test_battle_group.mjs tools/test_arena_kit_revision.mjs` to check the curve, exact funds, unlocks, old receipts, legacy gear and frozen Arena rules. The two regression checks reproduced 24 instead of 3 for missing armour and 885 instead of 80 at the C boundary before the change.
