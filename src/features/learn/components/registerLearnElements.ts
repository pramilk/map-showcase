import { OrderAnimation } from './OrderAnimation';
import { SearchAnimation } from './SearchAnimation';

const ELEMENTS = { 'search-animation': SearchAnimation, 'order-animation': OrderAnimation };

for (const [name, element] of Object.entries(ELEMENTS)) {
  if (!customElements.get(name)) customElements.define(name, element);
}
