/**
 * Entry point. Add ?debug to the address to get window.starbirth, a handle on the running simulation that the
 * tests use.
 */
import { start } from './app.js';

if (new URLSearchParams(location.search).has('debug')) {
  import('./debug.js');
}
start();
