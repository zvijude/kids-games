import { startQuizScreen } from './quiz-screen';

const rootElement = document.querySelector<HTMLElement>('#quiz-root');
if (rootElement === null) throw new Error('index.html must contain #quiz-root');
startQuizScreen(rootElement);
