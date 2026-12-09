import { createApp } from 'vue';
import App from './App.vue';
import { install as installDirectives } from './directives';

import './styles/tokens.css';
import './styles/base.css';
import './styles/controls.css';
import './styles/motion.css';

const app = createApp(App);
installDirectives(app);
app.mount('#app');
