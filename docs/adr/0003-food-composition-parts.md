# Compositions keep parts and store combined nutrients

A composition is a normal Food for logging: nutrient amounts for its base are written on the Food, using the same scaling as an Intake. The parts stay, because the mix is part of what the Food is. Each part is an amount in that component's own measure, not a percentage, because catalog foods are grams, millilitres, or units and those do not share a scale. Those amounts together are one base of the composed Food (one unit, 100 g, 100 ml, or 1 kg). Nutrient rows are rewritten when a part Food's nutrients change, so the stored amounts stay equal to the parts. The parts themselves are fixed at creation.

## Considered options

- **Store only the parts and sum them whenever an Intake is read.** Rejected. Every diet total would walk the mix, including mixes of mixes.
- **Copy nutrients once and drop the parts.** Rejected. The mix would not stay on the Food.
- **Store percentages of one shared measure.** Rejected. A unit food and a gram food have no common percentage.
