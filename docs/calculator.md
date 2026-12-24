# Calculator expression reference

Enter one formula per line in the dashboard. For a reusable project file, follow the [JSON example](../examples/divider/measurements.json) and escape double quotes inside expressions. Each named metric must return a finite real number. Functions are case insensitive. Signal, parameter and metric names are case sensitive. A batch accepts up to 64 metrics. Each expression can contain up to 2,048 characters and 512 tokens.

## Steady-state transient measurements

```text
Vavg = average(clip(VT("/VOUT") 40u 50u))
Ripple_mV = 1k * peakToPeak(clip(VOUT, 40u, 50u))
Vrms = rms(clip(VOUT 40u 50u))
T1 = cross(VT("/SW") 1.65 1 "rising" nil nil)
T2 = cross(SW, 1.65, 2, rising)
Fsw_Hz = 1 / (T2 - T1)
```

T1 and T2 select the first two rising crossings in the entire waveform. Clip SW first to exclude startup. Crossing times use linear interpolation between adjacent samples. An absent edge produces an error for that metric. Other columns remain available.

## Power and efficiency

```text
Pin_W = average(clip(-VIN * IT("/V0/PLUS") 40u 50u))
Pout_W = average(clip(VOUT * IT("/Rload/PLUS") 40u 50u))
Efficiency_pct = 100 * Pout_W / Pin_W
E_J = integ(VDS * ID 40u 40.002u)
```

Check names and current directions in your CSV first. These expressions assume the source current enters the positive source terminal, the load current enters the load and all voltages have a common reference. Choose an integer number of steady-state cycles. Include separate driver supplies in total input power when relevant. E_J includes all drain-to-source energy in the specified interval. For switching loss, select actual turn-on and turn-off windows and decide how to account for conduction energy.

## AC transfer function

```text
Gain_dB = value(dB20(VF("/out") / VF("/in")) 1k)
UGB_Hz = cross(dB20(VF("/out") / VF("/in")) 0 1 "falling" nil nil)
Angle_deg = value(phaseDegUnwrapped(VF("/out") / VF("/in")) UGB_Hz)
```

For phase margin, first verify the loop gain definition, sign convention and unwrapped phase branch. A voltage transfer function alone does not establish loop stability. Interpolation is linear in Hz. Use adequate frequency resolution around crossings.

## Supported functions

| Syntax | Meaning |
| --- | --- |
| `VT("/out")`, `IT("/V0/PLUS")` | Transient signals. Lookup tries exact names, a stripped leading slash, dotted hierarchy and a final colon before the terminal. Check numeric terminal names against the CSV. |
| `VF`, `IF`, `VS`, `IS` | AC and DC sweep signals with ac_ and dc_ prefixes respectively. |
| `getData("M1:d")`, `v("out" ?result "ac")`, `i` | Raw name lookup with optional tran, ac or dc selection. The waveform CSV excludes .info scalars. |
| `VAR("bias")` | Swept parameter at the current point. |
| `+ - * / ** ^`, `pow(a,b)`, `sqr(a)` | Scalar and vector arithmetic. Vectors must share the same domain and axis. Complex values support addition, subtraction, multiplication, division and squaring. Other powers require real inputs. |
| `abs`, `mag`, `real`, `imag`, `dB20`, `dB10` | Magnitude, components and magnitude in decibels. Zero magnitude is invalid for decibels and phase. |
| `phase`, `phaseDeg`, `phaseDegUnwrapped` | Phase in degrees. The first two use principal angles. The last corrects 360-degree jumps between adjacent samples. |
| `ln`, `log10`, `sqrt`, `exp` | Real-valued, pointwise transformations. |
| `clip(w start stop)`, `value(w x)` | Interpolate linearly without extrapolation. A nil clip boundary uses the corresponding endpoint. Convert complex data to a real quantity before calling value. |
| `cross(w level n edge nil nil)` | One crossing. Count from 1 or use negative indices from the end. Choose rising, falling or either. Both trailing nil arguments are optional. A rising crossing starts below the level and ends at or above it. Falling reverses those conditions. |
| `average`, `avg`, `rms`, `integ(w)`, `integ(w a b)` | Trapezoidal integration on the original axis. The average divides by interval length. RMS integrates squared samples, normalizes and takes the square root. Products are evaluated at sample points. |
| `deriv`, `iinteg`, `xval` | Three-point derivative on nonuniform grids with one-sided endpoints, cumulative trapezoidal integral from zero and independent-axis waveform. |
| `ymin`, `ymax`, `peakToPeak`, `first`, `last` | Real-waveform extrema, range and endpoints. |

Separate arguments with commas or spaces. For negative arguments use commas or attach the sign to the number as in `cross(w -3 1 falling)`. Write subtraction as `a - b`. Numbers accept scientific notation and suffixes T, G, M, meg, k, K, m, u, n, p, f, a, z and y. M is mega and m is milli. There is no dimensional analysis.

Metrics can refer to other scalar metrics, including forward references. When a name is ambiguous, an unquoted identifier selects the metric. Use VT or getData to select the waveform explicitly. The parser does not execute JavaScript, SKILL, OCEAN or file operations. Waveform families, multi-crossing lists, arbitrary keyword arguments and direct ADE database access are unsupported.

## Data quality

- The reader processes one point at a time using full SmartAnaSim CSV signals referenced by the formulas. Chart downsampling does not affect results. Save only the signals you need for large runs.
- Axes must increase strictly. Mixed files use time and ac_freq where available. Run DC and transient sweeps separately. Legacy charts may display a shared axis for mixed analyses.
- Review rows[].errors in results.json. Missing signals, sample gaps, incompatible axes, division by zero, extrapolation, cycles and nonfinite results are reported as errors.
- To compare with ViVA, use the same data, sign conventions, interval and adequate time resolution. Interpolation, endpoints, RMS and phase conventions may differ. For specialized calculations see [custom metrics](custom-metric.md).

[Back to the README](../README.md)
