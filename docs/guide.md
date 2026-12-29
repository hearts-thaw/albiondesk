[AlbionDesk](../README.md) / Calculation guide

# Reading the estimates

All prices in the screenshots are fictional. Use **Try demo** to reproduce them. For your own prices, see [market setup](setup.md).

## Refine or sell

**Leftovers** compares instant sales in both cases. Both paths pay sales tax. The refining path also pays the station charge and any extra hauling.

Take the demo’s 240 T5.1 Titanium Ore and 307 T4.1 Steel Bars. The ore covers 80 complete starting recipes, so only 80 bars enter the comparison. You keep the other 227 whichever path you choose.

| Choice | Calculation | Net silver |
| --- | --- | ---: |
| Sell the inputs | (240 × 515 + 80 × 410) × 0.96 | 150,144.00 |
| Refine and sell | 126.4 × (1,365 × 0.96 − 27.36) | 162,176.26 |
| Advantage of refining | Refined proceeds less input proceeds | **12,032.26** |

The 126.4 bars are an average across repeated passes. Small batches can differ. The station rate here is 380 silver per 100 nutrition.

Leave both quantities blank to compare gain per finished unit at the best bids. For a batch, enter both amounts, or just raw material for T2. Batch mode uses enough bids to cover each quantity in one city. **Compare tiers** uses top bids before hauling.

## Plan a refining batch

![The demo planner shows the inputs and break-even sale price for 100 T4 Steel Bars.](images/plan.png)

1. In **Opportunities**, set the target output and how you plan to buy and sell. Update **Markets & station fees**. The initial 500 silver per 100 nutrition is an example.
2. Use **Open** on a priced route or **Scan list** to see missing prices. For 100 flat T4 Steel Bars without Focus, the direct recipe needs 128 Iron Ore and 64 Bronze Bars at average returns.
3. Scan Tin Ore, Copper Bars and Copper Ore to compare making the Bronze Bars yourself. **Buy or refine?** compares routes with the same final output.
4. Check **Compare scanned cities** and set a hauling cost for the entire batch. Auto can choose a different city for each material. The listed cities form a shopping list. You choose the travel order.
5. Check the target price, then export the plan as CSV. Opening a ranked route clears manual prices.

| Output | Refining city |
| --- | --- |
| Metal bars | Thetford |
| Planks | Fort Sterling |
| Cloth | Lymhurst |
| Leather | Martlock |
| Stone blocks | Bridgewatch |

Buy and sell markets are independent. Pin either side or select **Auto both**. Auto compares fully priced routes before travel costs. It uses a single market per input and a single market for the finished sale. Each intermediate is either bought in full or made in full. Travel time and risk have no automatic silver value.

### Material returns

The refining multiplier starts at 1.58. Add the daily bonus as a fraction and 0.59 for a step with Focus. The return rate is `1 − 1 / multiplier`. Focus may apply to all steps or only the final tier. Check that you have enough Focus.

For N crafts consuming K of a material each, the starting stack is `ceil((N − 1) × K / multiplier) + K`. This reserves a complete final recipe because its returns arrive after you use it. The planner charges for the whole stack and gives no resale credit for remaining inputs.

- Enchanted T4 uses flat T3 refined material. Higher tiers use matching enchantments.
- Enchanted stone produces 2, 4 or 8 flat blocks per craft at .1, .2 or .3 and uses the same quantity of lower blocks. The target rounds up to whole crafts. Earlier stages use flat rock.
- Estimated station fee per output is `2^(tier + output enchantment) × 0.1125 × station rate / 100`. T2 is free. Fees apply at every step.

## Price a craft

![Five T5.4 Realmbreakers in the crafting demo, with cost per unit, artifact cost and break-even price.](images/craft.png)

Search by English name or select a category. Choose tier, enchantment, ingredient option and sale quality. **Crafts** counts recipe runs. Three runs of a ten-unit meal produce 30 meals. The chosen quality applies to every item sold. The app keeps separate prices by quality and does not predict quality rolls.

Set **Fee / craft** to the silver charge for one craft at the station. Enter zero for a free station. Recipe silver is included separately. Set a material method for the batch or change it by ingredient.

| Method | Cost used in the estimate |
| --- | --- |
| Buy now | Sell offers covering the starting quantity |
| Buy order | Best bid plus one silver, with a 2.5% setup fee |
| Owned | Silver you give up by skipping an instant sale after tax |

**Start** estimates the whole stack to bring. **Used** is average consumption after returns. Profit charges the expected consumption at the starting stack’s average price. **Upfront silver** includes purchases, fees and hauling. Owned ingredients need no cash purchase. Unused inputs stay in your inventory.

City production starts with an 18% bonus. The model adds the 15% specialty where applicable, the daily bonus and 59% for eligible Focus crafts. The return rate is `1 − 100 / (100 + bonus percentage)`. A custom rate replaces this calculation. Non-returnable ingredients such as artifacts are consumed in full.

**From your scans** ranks fully priced items at the selected tier and enchantment before station fees. It uses the first recipe, automatic city, default material method and selected Focus setting. It ignores manual prices, daily bonuses and custom return rates. Open a result and enter the actual fee.

The calculator excludes journal income, Focus cost, breeding, quality distribution and multi-step crafting chains. Enter prices manually for unlisted items. Recipe settings and overrides are temporary.

## Profit, fees and risk

- **Net sale** deducts sales tax of 4% with Premium or 8% without it. A sell order costs another 2.5% per listing, including each full-batch update. A buy order adds 2.5% to purchase cost.
- **Profit** is net sale proceeds less materials, station charges, recipe fees and hauling.
- **ROI** is profit divided by cost, expressed as a percentage. A 20% ROI means 20,000 silver in profit per 100,000 spent.
- **Break-even** is the lowest whole-silver unit price that covers costs after fees. The target price also covers your chosen ROI.

Manual prices and posted orders assume full fills. Instant orders need enough scanned depth. Open orders cannot tell you daily sales volume. Partial repricing, buy order updates, game rounding and unobserved market changes can affect the outcome. Verify fees, recipes and prices in game before committing silver.
