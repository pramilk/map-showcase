import { OrderAnimation } from './OrderAnimation';
import { SearchAnimation } from './SearchAnimation';
import { StepThrough } from './StepThrough';

const ELEMENTS = {
  'search-animation': SearchAnimation,
  'order-animation': OrderAnimation,
  'step-through': StepThrough,
};

for (const [name, element] of Object.entries(ELEMENTS)) {
  if (!customElements.get(name)) customElements.define(name, element);
}
