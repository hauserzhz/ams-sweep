# Custom optimization metrics

To minimize peak-to-peak output voltage with a target of 10 mV, add this objective.json to the testbench directory.

```json
{"reduce":"custom","signal":"vout","direction":"min","target":0.01,"gain":0.0001}
```

Save the following as metric.mjs. Match the signal name to the CSV. This simple reader assumes unquoted fields without embedded commas. The example includes startup. Filter by sweep_value for steady-state measurements.

```js
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'

export default async function ({ csv, params }) {
  let low = Infinity, high = -Infinity
  for await (const line of createInterface({ input: createReadStream(csv) })) {
    const [, signal, , , re] = line.split(',')
    if (signal !== 'vout' || !re?.trim()) continue
    const v = Number(re)
    if (!Number.isFinite(v)) throw Error('Invalid vout')
    low = Math.min(low, v)
    high = Math.max(high, v)
  }
  if (low === Infinity) throw Error('Missing vout')
  return high - low
}
```

The callback receives a single-point CSV path and the current parameter object. Return a finite number. Only metric.mjs is copied into the loop directory. Prefer Node built-ins and review the code before running it with your local account permissions. See [optimization](../README.md#optimization).
