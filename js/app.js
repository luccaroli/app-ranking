document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('word-cloud-canvas');
  const container = document.getElementById('word-cloud-container');
  const loading = document.getElementById('loading');
  const totalReviewsEl = document.getElementById('total-reviews');
  const averageSentimentEl = document.getElementById('average-sentiment');
  const filterBtns = document.querySelectorAll('.filter-btn');
  const complaintsBody = document.getElementById('complaints-body');

  let allData = null;
  let currentFilter = 'all';

  // Fetch data
  fetch('assets/data.json')
    .then(response => response.json())
    .then(data => {
      allData = data;
      loading.style.display = 'none';
      updateVisualization();
    })
    .catch(error => {
      console.error('Error loading data:', error);
      loading.textContent = 'Erro ao carregar dados.';
    });

  // Filter handling
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      updateVisualization();
    });
  });

  function updateVisualization() {
    if (!allData) return;

    // Resize canvas to container
    canvas.width = container.offsetWidth;
    canvas.height = container.offsetHeight;

    let words = [];
    let totalReviews = 0;
    let totalScore = 0;
    let reviewCount = 0;

    // Calculate stats
    if (allData.reviews) {
      const filteredReviews = allData.reviews.filter(r =>
        currentFilter === 'all' || r.source === currentFilter
      );
      totalReviews = filteredReviews.length;

      if (totalReviews > 0) {
        totalScore = filteredReviews.reduce((acc, r) => acc + (r.score || 0), 0);
        reviewCount = filteredReviews.filter(r => r.score).length;
      }
    }

    // Prepare word list for cloud
    // Prepare word list for cloud
    const combinedStats = [...(allData.wordStats || []), ...(allData.bigramStats || [])];

    words = combinedStats.map(item => {
      let weight = 0;
      if (currentFilter === 'all') {
        weight = item.count;
      } else if (currentFilter === 'ios') {
        weight = item.ios;
      } else if (currentFilter === 'android') {
        weight = item.android;
      }
      return { ...item, weight };
    }).filter(w => w.weight > 0);

    // Sort by weight
    words.sort((a, b) => b.weight - a.weight);

    // Render Top Complaints Table
    renderComplaintsTable(words.slice(0, 20));

    // Prepare list for WordCloud library [word, weight]
    const cloudList = words.slice(0, 80).map(w => [w.word, w.weight]);

    // Update Stats
    totalReviewsEl.textContent = totalReviews;
    averageSentimentEl.textContent = reviewCount > 0 ? (totalScore / reviewCount).toFixed(1) + ' / 5.0' : '-';

    // Render Word Cloud
    WordCloud(canvas, {
      list: cloudList,
      gridSize: 8,
      weightFactor: function (size) {
        const maxWeight = cloudList[0] ? cloudList[0][1] : 1;
        return (size / maxWeight) * (container.offsetWidth / 10);
      },
      fontFamily: 'Inter, sans-serif',
      fontWeight: 700,
      color: function (word, weight) {
        // Strict Meliuz Palette: Pink/Magenta shades
        const colors = ['#E80A50', '#C20842', '#FF1F6D', '#A30636', '#E80A50'];
        return colors[Math.floor(Math.random() * colors.length)];
      },
      rotateRatio: 0,
      backgroundColor: '#FFFFFF',
      shape: 'rectangular',
      drawOutOfBound: false,
      shrinkToFit: true
    });

    // Ensure table is rendered
    if (words.length > 0) {
      document.querySelector('.complaints-list').style.display = 'block';
    } else {
      document.querySelector('.complaints-list').style.display = 'none';
    }
  }

  function renderComplaintsTable(items) {
    complaintsBody.innerHTML = '';

    if (!items || items.length === 0) {
      complaintsBody.innerHTML = '<tr><td colspan="4">Nenhum dado encontrado.</td></tr>';
      return;
    }

    items.forEach(item => {
      const row = document.createElement('tr');

      const relevantReviews = allData.reviews.filter(r =>
        r.text && r.text.toLowerCase().includes(item.word) &&
        (currentFilter === 'all' || r.source === currentFilter)
      );

      const versions = [...new Set(relevantReviews.map(r => r.version).filter(v => v))].slice(0, 3).join(', ');

      let platform = 'Ambos';
      if (item.ios > 0 && item.android === 0) platform = 'iOS';
      if (item.android > 0 && item.ios === 0) platform = 'Android';
      if (currentFilter !== 'all') platform = currentFilter === 'ios' ? 'iOS' : 'Android';

      row.innerHTML = `
                <td><strong>${item.word}</strong></td>
                <td>${item.weight}</td>
                <td>${platform}</td>
                <td>${versions || 'N/A'}</td>
            `;
      complaintsBody.appendChild(row);
    });
  }

  window.addEventListener('resize', () => {
    updateVisualization();
  });
});
