---

title: How the antipode map works
description: Finding the point on the other side of the world, deciding whether it is land, and why so little land is opposite other land.
published: 2026-11-30
group: tools
---

The **antipode** of a place is the point you would reach by going straight down through the centre of the Earth and out the other side. The [antipode map](/antipode-map/) finds it and says what is there.

![A line from one point through the centre of the Earth reaches its antipode](/blog-media/antipode-through.svg)

## Finding the point

No trigonometry is needed. Take Madrid, at latitude 40.4 north and longitude 3.7 west:

<step-through>
  <img src="/blog-media/antipode-steps-1.svg" alt="Start at latitude 40.4, longitude -3.7" />
  <img src="/blog-media/antipode-steps-2.svg" alt="Change the sign of the latitude: -40.4" />
  <img src="/blog-media/antipode-steps-3.svg" alt="Add 180 degrees to the longitude: 176.3, which is in New Zealand" />
</step-through>

1. **Change the sign of the latitude.** North becomes the same distance south.
2. **Move the longitude half way round**, by adding 180°, and bring it back into the range −180 to 180 if needed.

The result is 40.4° south, 176.3° east, in New Zealand. The way there over the surface is half the circumference, about 20,015 km, in any direction you set off. Straight through is the diameter, about 12,742 km. On the two sides the clocks of the Sun are 12 hours apart and the seasons are reversed.

## Is it land?

Country outlines are shapes on a sphere. Asking whether a point lies inside one is done with [d3-geo](https://d3js.org/d3-geo), which treats edges as arcs of great circles, so countries that cross the date line or surround a pole need no special cases. If no country contains the point, it is at sea: the ocean is named from rough boundaries, and the nearest outline point gives the closest land.

## So little land is opposite land

![The world with every land mass also drawn at its antipode, in orange](/blog-media/antipode-land.svg)

The orange shapes are all the land moved to the other side. Where orange lies on grey, there is land on both ends. Measured with these outlines and 40,000 points spread evenly over the globe:

- land covers about **29%** of the Earth;
- only about **13%** of that land has land at its antipode.

The reason is that land is bunched into one half of the globe, with the Pacific filling much of the other.

## Drawing the flipped land

Each point of every outline is reflected the same way. A flat map then has a problem: a shape that crosses longitude 180 would be drawn stretched right across the world. So longitudes are allowed to run past 180, keeping neighbouring points close, and the map draws the shape in one piece.

## Limits

The outlines are [Natural Earth](https://www.naturalearthdata.com/) at 1:110 million, public domain. They leave out small islands and simplify coasts, so a point near a shore can be reported on the wrong side of it. The city list is a short, hand-picked one, kept in your browser.

## The code

The source is open:

- [The antipode, countries and oceans](https://github.com/pramilk/map-showcase/blob/main/src/features/antipode/domain/antipode.ts)
- [The flipped land](https://github.com/pramilk/map-showcase/blob/main/src/features/antipode/domain/antipodalLand.ts)
- [The city list search](https://github.com/pramilk/map-showcase/blob/main/src/shared/gazetteer/cities.ts)
