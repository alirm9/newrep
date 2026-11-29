'use strict';

async function getRandomJoke() {
  try {
    const response = await fetch('https://api.chucknorris.io/jokes/random');
    if (!response.ok) throw new Error(`HTTP error: ${response.status}`);

    const data = await response.json();
    console.log(data.value);
  } catch (error) {
    console.error('Failed to fetch joke:', error);
  }
}

getRandomJoke();