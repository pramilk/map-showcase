import type { ToolPageText } from '../shared/site/ToolPageText';

export const OUTLINE_PAGE: ToolPageText = {
  article: 'how-the-outline-game-works',
  title: 'Guess the outline: name countries and US states from their shape | MapShowcase',
  description:
    'A map quiz of countries of the world and states of the United States, drawn as plain outlines. Choose the name from four, or type it. Ten to a round, at three levels of difficulty.',
  quickSteps: ['Pick countries or states', 'Name the outline', 'See where it is'],
  steps: [
    'Choose to guess the countries of the world or the states of the United States, and how hard it should be.',
    'Choose how to answer: from four names, or by typing the name. Typing accepts other spellings and common names, such as Ivory Coast or USA.',
    'Press Start. Each round is ten outlines. After each answer a small map shows where the place is.',
    'At the end, the ones you missed are listed with their shapes. Your best score at each level is kept in this browser.',
  ],
  figures: [
    {
      name: 'outline',
      alt: 'A green outline of a country on a card, with four names to choose from and a progress bar',
      caption: 'An outline, four names to choose from, and the number of the question.',
    },
  ],
  method:
    'The shapes come from Natural Earth (countries) and the US Census Bureau (states), simplified so that the page stays small. Each is drawn alone on a map centred on itself, so that a country near a pole or the date line is not stretched or torn, and fitted to its box so that Malta and Russia fill it equally.',
  faq: [
    {
      question: 'Why is a country I know missing?',
      answer:
        'Places whose status is disputed, territories and the polar lands are left out, so that no side is taken and no question is unfair. Very small countries are not in the data used.',
    },
    {
      question: 'What makes a level harder?',
      answer:
        'Size. The easier level asks only about the biggest places, which are the best known; the harder level asks about every one, including islands a few pixels across.',
    },
    {
      question: 'Is anything sent anywhere, or kept?',
      answer:
        'Nothing is sent. Everything is worked out in your browser. Only your best score at each level is kept, in this browser.',
    },
    {
      question: 'Do I have to type the name exactly?',
      answer:
        'No. Capitals, accents and “the” do not matter, and common alternatives are accepted: USA, UK, Ivory Coast, Burma, Czech Republic, Holland and more.',
    },
  ],
};
