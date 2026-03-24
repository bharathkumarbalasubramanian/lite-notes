document.addEventListener('DOMContentLoaded', () => {
    const noteInput = document.getElementById('note-input');
    const submitBtn = document.getElementById('submit-btn');
    const consentModal = document.getElementById('consent-modal');
    const consentDataPreview = document.getElementById('consent-data-preview');
    const denyBtn = document.getElementById('deny-btn');
    const grantBtn = document.getElementById('grant-btn');
    const vaultGrid = document.getElementById('vault-grid');
    const vaultCount = document.getElementById('vault-count');
    
    // Create loading toast in DOM
    const toast = document.createElement('div');
    toast.className = 'loading-toast';
    toast.innerHTML = `<div class="spinner"></div><span>AI is reasoning locally...</span>`;
    document.body.appendChild(toast);

    // Initial load
    fetchVault();

    // Event Listeners
    submitBtn.addEventListener('click', () => {
        const content = noteInput.value.trim();
        if (!content) return;
        
        // Open Hushh Consent Modal
        consentDataPreview.textContent = content;
        consentModal.classList.remove('hidden');
    });

    denyBtn.addEventListener('click', () => {
        consentModal.classList.add('hidden');
    });

    grantBtn.addEventListener('click', async () => {
        consentModal.classList.add('hidden');
        const content = noteInput.value.trim();
        
        if (!content) return;

        // Show Processing Toast
        toast.querySelector('span').textContent = 'AI is reasoning locally...';
        toast.querySelector('.spinner').style.display = 'block';
        toast.classList.add('show');

        try {
            const res = await fetch('/api/notes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content, consent: true })
            });

            const data = await res.json();
            
            if (res.ok) {
                noteInput.value = '';
                toast.querySelector('span').textContent = `Classified as ${data.note.category} ✨`;
                toast.querySelector('.spinner').style.display = 'none';
                
                // Add note to vault UI
                addNoteToUI(data.note, true);
                
                setTimeout(() => toast.classList.remove('show'), 3000);
            } else {
                toast.querySelector('span').textContent = data.error || 'Failed to process';
                toast.querySelector('.spinner').style.display = 'none';
                setTimeout(() => toast.classList.remove('show'), 3000);
            }
        } catch (err) {
            console.error(err);
            toast.querySelector('span').textContent = 'Error connecting to Local AI';
            toast.querySelector('.spinner').style.display = 'none';
            setTimeout(() => toast.classList.remove('show'), 3000);
        }
    });

    async function fetchVault() {
        try {
            const res = await fetch('/api/vault');
            const data = await res.json();
            if (data.notes && data.notes.length > 0) {
                vaultGrid.innerHTML = '';
                vaultCount.textContent = data.notes.length;
                data.notes.forEach(note => addNoteToUI(note));
            } else {
                vaultGrid.innerHTML = '<div class="empty-state">Your vault is empty.</div>';
                vaultCount.textContent = '0';
            }
        } catch (err) {
            console.error('Failed to fetch vault:', err);
        }
    }

    function addNoteToUI(note, prepend = false) {
        if (vaultGrid.querySelector('.empty-state')) {
            vaultGrid.innerHTML = '';
        }

        const card = document.createElement('div');
        card.className = 'vault-card';
        card.innerHTML = `
            <div class="card-header">
                <span class="category-tag">${note.category}</span>
                <span class="timestamp">${note.timestamp}</span>
            </div>
            <div class="card-content">
                ${escapeHTML(note.content)}
            </div>
        `;

        if (prepend) {
            vaultGrid.insertBefore(card, vaultGrid.firstChild);
            vaultCount.textContent = parseInt(vaultCount.textContent) + 1;
        } else {
            vaultGrid.appendChild(card);
        }
    }

    function escapeHTML(str) {
        return str.replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag] || tag)
        );
    }
});
