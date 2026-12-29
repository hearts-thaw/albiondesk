[AlbionDesk](../README.md) / Market setup

# Connect your market scans

For manual prices, open **Batch planner**, **Crafting** or **Leftovers** and type a unit price in the table. Clear the field to go back to scanned prices. The steps below enable automatic updates.

## Connect once

1. Install [Albion Data Client](https://www.albion-online-data.com/client) on the same computer. Follow its setup instructions for your platform.
2. If you run the client manually, merge the settings below into its `config.yaml`. For a new configuration, copy [config.example.yaml](../config.example.yaml) beside the client executable and rename the copy to `config.yaml`. Preserve any existing settings.
3. Restart one instance of the client from its own directory. Start AlbionDesk using the [quick start](../README.md#quick-start) and leave demo mode.
4. Open an item listing in a city market. Check the last received item under the heading and confirm the price in **Market scans**. **Client connected** means the socket is open. A new order confirms the feed is working.

```yaml
EnableWebsockets: true
AllowedWebsocketHosts:
  - localhost
  - 127.0.0.1
```

AlbionDesk listens to `marketorders.ingest` at `ws://localhost:8099/ws`. Keep both ports local. The app does not interact with the game, ask for credentials or send orders to a price service. Check the Data Client’s own upload settings separately.

## Which market page should I open?

| Intended transaction | Open in Albion | How AlbionDesk values it |
| --- | --- | --- |
| Buy now | Sell offers | Cheapest offers first, up to the required quantity |
| Place a buy order | Buy requests | Highest bid plus one silver and the setup fee |
| Sell now or value owned materials | Buy requests | Highest bids first, after tax |
| Place a sell order | Sell offers | Lowest offer minus one silver, with a floor of one |

Scan enough pages to cover the required volume. Open each relevant city, tier, enchantment and quality. History charts do not contain individual orders.

**Supported markets** include Thetford, Fort Sterling, Martlock, Lymhurst, Bridgewatch, Caerleon and Brecilien. Black Market orders are excluded.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The page does not load | Extract the whole ZIP, keep the launcher open and use the localhost URL. Close an older launcher if port 8776 is busy. |
| Client offline | Click **Setup**. Verify the client is running with WebSockets enabled on port 8099 and restart it after configuration changes. |
| Connected with no orders | Open a fresh listing. Check client capture and Npcap using the [client FAQ](https://www.albion-online-data.com/client-faq). AlbionDesk cannot read encrypted market data. |
| A route is missing prices | Use **Scan list**. Check order side, available quantity, market filters, quality and age. Clear a stale book and scan it again. |
| Scans disappeared | Use the same browser profile and `http://localhost:8776/`. Check storage permissions and scan age. A different host or port uses separate browser storage. |

Use one tab. AlbionDesk keeps orders by city, item, side and order ID. Filled orders can remain until you clear them or they expire. The selected age filter goes up to 24 hours. **Clear all scans before switching game regions** because the feed lacks a reliable region identifier.

Older saved scans and station fees use the same storage key. The first launch with early versions of the market settings resets city pins to Auto. Recheck hauling after any route change.
