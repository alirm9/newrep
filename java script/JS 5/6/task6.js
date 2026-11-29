'use strict';

const jokeForm = document.querySelector('#joke-form');
const queryInput = document.querySelector('#query');
const resultsContainer = document.querySelector('#results');

jokeForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const query = queryInput.value.trim();
  if (!query) return;

  try {
    const response = await fetch(`https://api.chucknorris.io/jokes/search?query=${encodeURIComponent(query)}`);
    if (!response.ok) throw new Error(`HTTP error: ${response.status}`);

    const data = await response.json();
    resultsContainer.innerHTML = '';

    for (const joke of data.result) {
      const article = document.createElement('article');
      const p = document.createElement('p');
      p.textContent = joke.value;

      article.appendChild(p);
      resultsContainer.appendChild(article);
    }
  } catch (error) {
    console.error('Search failed:', error);
  }
});