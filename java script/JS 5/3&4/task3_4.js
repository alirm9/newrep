'use strict';

const form = document.querySelector('#search-form');
const queryInput = document.querySelector('#query');
const resultsContainer = document.querySelector('#results');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const query = queryInput.value.trim();
  if (!query) return;

  try {
    const response = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
    if (!response.ok) throw new Error(`HTTP error: ${response.status}`);

    const tvShows = await response.json();

    // Clear old results before appending new ones
    resultsContainer.innerHTML = '';

    for (const item of tvShows) {
      const show = item.show;

      const article = document.createElement('article');

      // 1. Name in <h2>
      const heading = document.createElement('h2');
      heading.textContent = show.name;

      // 2. URL in <a> with target="_blank"
      const link = document.createElement('a');
      link.href = show.url;
      link.target = '_blank';
      link.textContent = 'Show Details';

      // 3. Medium image (Task 4 ternary operator for fallback)
      const img = document.createElement('img');
      img.src = show.image ? show.image.medium : 'https://placehold.co/210x295?text=Not%20Found';
      img.alt = show.name;

      // 4. Summary in <div> (since API summary already contains <p> tags)
      const summaryDiv = document.createElement('div');
      summaryDiv.innerHTML = show.summary || 'No summary available.';

      article.append(heading, link, document.createElement('br'), img, summaryDiv);
      resultsContainer.appendChild(article);
    }
  } catch (error) {
    console.error('Error fetching shows:', error);
  }
});