import { OrderAnimation } from './OrderAnimation';
import { SearchAnimation } from './SearchAnimation';
import { StepThrough } from './StepThrough';
import { TerrainSample } from './TerrainSample';

const ELEMENTS = {
  'search-animation': SearchAnimation,
  'order-animation': OrderAnimation,
  'step-through': StepThrough,
  'terrain-sample': TerrainSample,
};

for (const [name, element] of Object.entries(ELEMENTS)) {
  if (!customElements.get(name)) customElements.define(name, element);
}
