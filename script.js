
'use strict';

document.documentElement.classList.add('js');

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const KEY = 'campus-lostlink-v1';
const API_BASE = 'http://localhost:8080/api';
const API_SERVER = 'http://localhost:8080';

// Extract readable error messages from backend responses.
async function getApiError(response, fallback) {
    let body = '';

    try {
        body = await response.text();
    } catch (error) {
        return fallback;
    }

    if (!body) {
        return fallback;
    }

    try {
        const data = JSON.parse(body);
        return data.error || data.message || fallback;
    } catch (error) {
        return body;
    }
}

const today = () => {
    const date = new Date();

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
    ].join('-');
};

const sampleDate = (daysAgo) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
    ].join('-');
};

const samples = [
    {
        id: 'sample-1',
        title: 'Brown leather wallet',
        type: 'Found',
        category: 'Personal items',
        location: 'Library · reading area',
        date: sampleDate(0),
        description: 'A brown wallet was found near the reading tables. The owner should describe the contents to verify ownership.',
        contact: 'Example only — this is not a real report.',
        art: 'wallet',
        color: '#e9d6bd'
    },
    {
        id: 'sample-2',
        title: 'Sage green tumbler',
        type: 'Lost',
        category: 'Personal items',
        location: 'CICS building',
        date: sampleDate(1),
        description: 'An insulated green tumbler, last seen after class. It has a small identifying mark on its base.',
        contact: 'Example only — this is not a real report.',
        art: 'bottle',
        color: '#dce6ce'
    },
    {
        id: 'sample-3',
        title: 'Wireless headphones',
        type: 'Found',
        category: 'Electronics',
        location: 'Student lounge',
        date: sampleDate(1),
        description: 'Black over-ear headphones were left on a table. Describe the brand and other identifying details.',
        contact: 'Example only — this is not a real report.',
        art: 'headphones',
        color: '#e0e1dc'
    },
    {
        id: 'sample-4',
        title: 'Blue spiral notebook',
        type: 'Lost',
        category: 'School essentials',
        location: 'Engineering building',
        date: sampleDate(2),
        description: 'A blue spiral notebook with handwritten class notes. The front page has an identifying name.',
        contact: 'Example only — this is not a real report.',
        art: 'notebook',
        color: '#dbe4e9'
    },
    {
        id: 'sample-5',
        title: 'Keys with a green strap',
        type: 'Found',
        category: 'Personal items',
        location: 'Campus canteen',
        date: sampleDate(2),
        description: 'A small set of keys attached to a green strap. Please identify how many keys are attached.',
        contact: 'Example only — this is not a real report.',
        art: 'keys',
        color: '#e8e4d2'
    },
    {
        id: 'sample-6',
        title: 'Canvas tote bag',
        type: 'Resolved',
        originalType: 'Lost',
        category: 'Personal items',
        location: 'Main building',
        date: sampleDate(3),
        description: 'This example bag has been reunited with its owner.',
        contact: 'Example only — this is not a real report.',
        art: 'bag',
        color: '#e4dacc'
    }
].map((item) => ({ ...item, sample: true }));

let reports = [];
let storageWarning = false;

try {
    const savedReports = JSON.parse(localStorage.getItem(KEY) || '[]');

    if (Array.isArray(savedReports)) {
        reports = savedReports
            .filter((report) => {
                return report
                    && typeof report.id === 'string'
                    && typeof report.title === 'string'
                    && ['Lost', 'Found', 'Resolved'].includes(report.type)
                    && typeof report.category === 'string'
                    && typeof report.location === 'string'
                    && /^\d{4}-\d{2}-\d{2}$/.test(report.date)
                    && typeof report.description === 'string'
                    && typeof report.contact === 'string';
            })
            .map((report) => ({
                ...report,
                sample: false,
                photo: typeof report.photo === 'string'
                    && /^data:image\/(jpeg|png|webp);base64,/.test(report.photo)
                    ? report.photo
                    : ''
            }));
    }
} catch (error) {
    storageWarning = true;
}

let filter = 'All';
let mine = false;
let currentId = null;

const allItems = () => [...reports, ...samples];

const esc = (value) => {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[character]));
};

// Load reports from the Spring Boot backend.
async function loadBackendReports() {
    try {
        const response = await fetch(`${API_BASE}/items`);

        if (!response.ok) {
            throw new Error(
                await getApiError(
                    response,
                    `Could not load reports (HTTP ${response.status}).`
                )
            );
        }

        const data = await response.json();

        reports = data.map((item) => {
            const isResolved = item.status === 'CLAIMED';
            const imagePath = item.imagePath || '';

            // Convert the backend image path into a browser-accessible URL.
            const photoUrl = imagePath
                ? `${API_SERVER}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`
                : '';

            return {
                id: String(item.itemId),
                title: item.itemName,
                type: isResolved ? 'Resolved' : item.type,
                originalType: isResolved ? item.type : undefined,
                category: item.category || '',
                location: item.location || '',
                date: item.dateReported,
                description: item.description || '',
                contact: item.contact || 'Please follow campus handover instructions.',
                photo: photoUrl,
                imagePath: imagePath,
                art: 'other',
                sample: false
            };
        });

        render();

        console.log('Reports loaded from MySQL:', reports);

    } catch (error) {
        console.error('Could not load reports:', error);
        toast(error.message || 'Could not load reports from the backend.');
    }
}

const art = (kind) => {
    const shapes = {
        wallet: `
            <g transform="rotate(-12 120 90)">
                <rect x="48" y="48" width="145" height="95" rx="10" fill="#925938" />
                <rect x="54" y="54" width="133" height="83" rx="7" fill="none" stroke="#c98f64" stroke-dasharray="3 3" />
                <rect x="155" y="80" width="45" height="30" rx="5" fill="#ab704a" />
                <circle cx="172" cy="95" r="4" fill="#dcbf83" />
            </g>
        `,
        bottle: `
            <g transform="rotate(12 120 90)">
                <rect x="90" y="30" width="65" height="130" rx="17" fill="#8ba481" />
                <path d="M101 45V143" stroke="#bacbad" stroke-width="9" opacity=".6" />
                <rect x="98" y="18" width="49" height="23" rx="5" fill="#49664c" />
                <text x="102" y="99" fill="#eff2e4" font-size="10" font-family="Arial">DAILY</text>
            </g>
        `,
        headphones: `
            <path d="M67 105V83a53 53 0 0 1 106 0v22" fill="none" stroke="#343d38" stroke-width="18" />
            <path d="M67 83a53 53 0 0 1 106 0" fill="none" stroke="#657069" stroke-width="6" />
            <rect x="51" y="92" width="35" height="65" rx="14" fill="#414b45" />
            <rect x="154" y="92" width="35" height="65" rx="14" fill="#414b45" />
            <rect x="74" y="97" width="13" height="55" rx="6" fill="#252d28" />
            <rect x="153" y="97" width="13" height="55" rx="6" fill="#252d28" />
        `,
        notebook: `
            <g transform="rotate(-12 120 90)">
                <rect x="68" y="25" width="105" height="140" rx="5" fill="#71919d" />
                <rect x="78" y="25" width="6" height="140" fill="#426874" />
                <path d="M92 64h65M92 77h65M92 90h65M92 103h48" stroke="#bed0cf" stroke-width="2" />
                <path d="M60 45h18M60 65h18M60 85h18M60 105h18M60 125h18M60 145h18" stroke="#dae1da" stroke-width="5" />
            </g>
        `,
        keys: `
            <g transform="rotate(22 120 90)">
                <rect x="95" y="15" width="28" height="70" rx="8" fill="#6d8861" />
                <circle cx="109" cy="90" r="22" fill="none" stroke="#a3aaa0" stroke-width="6" />
                <path d="M105 110v56h15v-12h12v-13h-12v-31" fill="#b7ac7e" />
                <path d="M93 111l-22 40 12 9 8-11 10 4 6-10-10-6 11-21" fill="#a3aaa0" />
            </g>
        `,
        bag: `
            <path d="M88 64V45a32 32 0 0 1 64 0v19" fill="none" stroke="#b9a986" stroke-width="9" />
            <path d="M58 62h125l-9 105H67z" fill="#d0bc92" />
            <path d="M75 65l4 91h83l5-91" fill="none" stroke="#bfa67b" stroke-width="2" />
            <text x="89" y="120" fill="#718361" font-size="15" font-family="Georgia">good day.</text>
        `,
        other: `
            <rect x="65" y="45" width="110" height="110" rx="16" fill="#9caf8b" />
            <path d="M120 76v48M96 100h48" stroke="#f4f6ed" stroke-width="8" />
        `
    };

    return `<svg viewBox="0 0 240 190" aria-hidden="true">
        ${shapes[kind] || shapes.other}
    </svg>`;
};

function visual(item) {
    const label = item.type === 'Resolved'
        ? 'RETURNED'
        : item.type.toUpperCase();

    const statusClass = item.type === 'Found'
        ? 'found'
        : item.type === 'Lost'
            ? 'lost'
            : 'resolved';

    const background = item.sample ? item.color : '#e6ebdf';

    const itemImage = item.photo
        ? `<img src="${esc(item.photo)}" alt="${esc(item.title)}">`
        : art(item.art);

    const sampleLabel = item.sample
        ? '<span class="sample-label">EXAMPLE REPORT</span>'
        : '';

    return `
        <div class="item-art" style="background: ${background}">
            <span class="status ${statusClass}">${label}</span>
            ${itemImage}
            ${sampleLabel}
        </div>
    `;
}

function formatDate(value) {
    return new Date(value + 'T12:00:00').toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
}

function render() {
    const query = $('#search').value.trim().toLowerCase();
    const category = $('#category').value;

    let list = allItems().filter((item) => {
        const isMine = !mine || !item.sample;
        const matchesStatus = filter === 'All' || item.type === filter;
        const matchesCategory = category === 'All' || item.category === category;

        const matchesSearch = !query || [
            item.title,
            item.location,
            item.description
        ].some((value) => value.toLowerCase().includes(query));

        return isMine && matchesStatus && matchesCategory && matchesSearch;
    });

    list.sort((a, b) => {
        return $('#sort').value === 'oldest'
            ? a.date.localeCompare(b.date)
            : b.date.localeCompare(a.date);
    });

    const itemCards = list.map((item, index) => `
        <button
            class="item"
            data-id="${esc(item.id)}"
            style="animation-delay: ${Math.min(index * 35, 200)}ms"
            aria-label="View ${esc(item.title)}"
        >
            <div>${visual(item)}</div>
            <div class="item-copy">
                <h3>${esc(item.title)}</h3>
                <p>↳ ${esc(item.location)}</p>
                <div class="item-bottom">
                    <span>${esc(formatDate(item.date))}</span>
                    <span>${esc(item.category)} <b>↗</b></span>
                </div>
            </div>
        </button>
    `).join('');

    $('#items').innerHTML = itemCards;
    $('#empty').hidden = list.length > 0;

    $('#result-count').textContent = (mine ? 'My reports · ' : '')
        + list.length
        + ' item'
        + (list.length === 1 ? '' : 's');

    $('#my-count').textContent = reports.length;

    $('#clear-filters').hidden = !(
        mine || query || category !== 'All' || filter !== 'All'
    );

    $$('[data-filter]').forEach((button) => {
        const selected = button.dataset.filter === filter;
        button.classList.toggle('active', selected);
        button.setAttribute('aria-pressed', String(selected));
    });

    $('#my-reports').style.fontWeight = mine ? '700' : '400';
}

$$('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
        filter = button.dataset.filter;
        render();
    });
});

$('#search').addEventListener('input', render);
$('#category').addEventListener('change', render);
$('#sort').addEventListener('change', render);

function resetFilters() {
    filter = 'All';
    mine = false;
    $('#search').value = '';
    $('#category').value = 'All';
    render();
}

$('#clear-filters').addEventListener('click', resetFilters);

$('#my-reports').addEventListener('click', () => {
    resetFilters();
    mine = true;
    render();

    $('#board').scrollIntoView({
        behavior: reduced ? 'instant' : 'smooth'
    });
});

const dialogs = $$('dialog');
let opener = null;

function openDialog(dialog) {
    opener = document.activeElement;
    dialog.showModal();
    document.body.classList.add('modal-open');
}

dialogs.forEach((dialog) => {
    dialog.querySelector('[data-close]').addEventListener('click', () => {
        dialog.close();
    });

    dialog.addEventListener('close', () => {
        document.body.classList.remove('modal-open');

        if (opener?.isConnected) {
            opener.focus();
        }
    });

    dialog.addEventListener('click', (event) => {
        if (event.target === dialog) {
            const bounds = dialog.getBoundingClientRect();

            const clickedOutside = event.clientX < bounds.left
                || event.clientX > bounds.right
                || event.clientY < bounds.top
                || event.clientY > bounds.bottom;

            if (clickedOutside) {
                dialog.close();
            }
        }
    });
});

let toastTimer;

function toast(message) {
    $('#toast').textContent = message;
    $('#toast').classList.add('show');

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        $('#toast').classList.remove('show');
    }, 4000);
}

function save(nextReports) {
    try {
        localStorage.setItem(KEY, JSON.stringify(nextReports));
        reports = nextReports;
        return true;
    } catch (error) {
        return false;
    }
}

function possibleMatches(item) {
    if (item.type === 'Resolved') {
        return [];
    }

    const words = item.title
        .toLowerCase()
        .split(/\W+/)
        .filter((word) => word.length > 3);

    const candidates = allItems()
        .filter((otherItem) => {
            return otherItem.id !== item.id
                && otherItem.type !== 'Resolved'
                && otherItem.type !== item.type
                && otherItem.category === item.category;
        })
        .map((otherItem) => {
            const sharedWords = words.filter((word) => {
                return otherItem.title.toLowerCase().includes(word);
            }).length;

            return {
                item: otherItem,
                score: sharedWords
            };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);

    return candidates.map((match) => match.item);
}

function showDetail(id) {
    const item = allItems().find((report) => report.id === id);

    if (!item) {
        return;
    }

    currentId = id;

    const matches = possibleMatches(item);

    const matchButtons = matches.length
        ? matches.map((match) => `
            <button class="match-link" data-match="${esc(match.id)}">
                ${esc(match.title)} · ${esc(match.type)}${match.sample ? ' · Example' : ''} ↗
            </button>
        `).join('')
        : '<p>No opposite-type reports in this category yet.</p>';

    const reportAction = !item.sample
        ? `
            <div class="detail-actions">
                <button class="button" id="resolve-item">
                    ${item.type === 'Resolved' ? 'Reopen report' : 'Mark as re ✓'}
                </button>

                <button class="button" id="delete-item">
                    Delete report
                </button>
            </div>
        `
        : '';

    const possibleConnections = item.type !== 'Resolved'
        ? `
            <div class="matches">
                <h3>Possible connections</h3>
                <p>
                    Suggestions by category and title, not verified matches.
                    Confirm identifying details before a handover.
                </p>
                ${matchButtons}
            </div>
        `
        : '';

    $('#detail-content').innerHTML = `
        <div class="detail-art">${visual(item)}</div>
        <h2>${esc(item.title)}</h2>
        <p class="detail-meta">
            ${esc(item.category)} · ${esc(formatDate(item.date))}<br>
            ↳ ${esc(item.location)}
        </p>
        <p class="detail-description">${esc(item.description)}</p>
        <div class="contact-box">
            <strong>${item.sample ? 'EXAMPLE REPORT' : 'HANDOVER / CONTACT INSTRUCTIONS'}</strong>
            ${esc(item.contact)}
        </div>
        ${reportAction}
        ${possibleConnections}
    `;

    if (!$('#detail-dialog').open) {
        openDialog($('#detail-dialog'));
    }
}

$('#items').addEventListener('click', (event) => {
    const itemButton = event.target.closest('[data-id]');

    if (itemButton) {
        showDetail(itemButton.dataset.id);
    }
});

$('#detail-content').addEventListener('click', async (event) => {
    const matchButton = event.target.closest('[data-match]');

    if (matchButton) {
        showDetail(matchButton.dataset.match);
        $('#detail-dialog').scrollTop = 0;
        return;
    }

    // Delete a report from MySQL.
    if (event.target.closest('#delete-item')) {
        const confirmed = window.confirm(
            'Are you sure you want to delete this report? This cannot be undone.'
        );

        if (!confirmed) {
            return;
        }

        try {
            const response = await fetch(
                `${API_BASE}/items/${encodeURIComponent(currentId)}`,
                {
                    method: 'DELETE'
                }
            );

            if (!response.ok) {
                throw new Error(
                    await getApiError(
                        response,
                        'Could not delete the report.'
                    )
                );
            }

            await loadBackendReports();

            $('#detail-dialog').close();
            currentId = null;

            toast('Report deleted successfully.');

        } catch (error) {
            console.error('Delete failed:', error);
            toast(error.message || 'Could not delete the report. Please try again.');
        }

        return;
    }

    // Update a report's status in MySQL.
    if (event.target.closest('#resolve-item')) {
        const item = reports.find(
            (report) => report.id === currentId
        );

        if (!item) {
            toast('Report not found.');
            return;
        }

        const nextStatus = item.type === 'Resolved'
            ? 'OPEN'
            : 'CLAIMED';

        try {
            const response = await fetch(
                `${API_BASE}/items/${encodeURIComponent(currentId)}/status?status=${nextStatus}`,
                {
                    method: 'PUT'
                }
            );

            if (!response.ok) {
                throw new Error(
                    await getApiError(
                        response,
                        'Could not update the report.'
                    )
                );
            }

            await loadBackendReports();

            showDetail(currentId);

            toast('Report status updated successfully.');

        } catch (error) {
            console.error('Status update failed:', error);
            toast(error.message || 'Could not update the report. Please try again.');
        }
    }
});

const form = $('#report-form');

let photo = '';
let photoPending = false;
let photoTask = 0;

$$('[data-report]').forEach((button) => {
    button.addEventListener('click', () => {
        form.reset();

        photo = '';
        photoPending = false;
        photoTask++;

        $('#photo-preview').hidden = true;
        $('#form-error').textContent = '';

        form.elements.type.value = button.dataset.report === 'Found'
            ? 'Found'
            : 'Lost';

        form.elements.date.max = today();
        form.elements.date.value = today();

        openDialog($('#report-dialog'));
    });
});

// Compress a selected photo before uploading it.
async function compressImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onerror = () => {
            reject(new Error('The photo could not be read.'));
        };

        reader.onload = () => {
            const image = new Image();

            image.onerror = () => {
                reject(new Error('This photo could not be opened. Try another JPG, PNG, or WebP.'));
            };

            image.onload = () => {
                const scale = Math.min(
                    1,
                    1000 / Math.max(image.width, image.height)
                );

                const canvas = document.createElement('canvas');

                canvas.width = Math.round(image.width * scale);
                canvas.height = Math.round(image.height * scale);

                const context = canvas.getContext('2d');

                if (!context) {
                    reject(new Error('Could not prepare the photo.'));
                    return;
                }

                context.fillStyle = '#f7f7f0';
                context.fillRect(0, 0, canvas.width, canvas.height);

                context.drawImage(
                    image,
                    0,
                    0,
                    canvas.width,
                    canvas.height
                );

                resolve(canvas.toDataURL('image/jpeg', 0.8));
            };

            image.src = reader.result;
        };

        reader.readAsDataURL(file);
    });
}

// Handle photo selection and preview.
form.elements.photo.addEventListener('change', async () => {
    const task = ++photoTask;

    photo = '';
    $('#photo-preview').hidden = true;
    $('#form-error').textContent = '';

    const file = form.elements.photo.files[0];

    photoPending = false;

    if (!file) {
        return;
    }

    const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/webp'
    ];

    const maximumSize = 5 * 1024 * 1024;

    if (!allowedTypes.includes(file.type) || file.size > maximumSize) {
        $('#form-error').textContent =
            'Choose a JPG, PNG, or WebP photo under 5 MB.';

        form.elements.photo.value = '';
        return;
    }

    photoPending = true;

    try {
        const result = await compressImage(file);

        if (task !== photoTask) {
            return;
        }

        photo = result;

        $('#photo-preview').src = photo;
        $('#photo-preview').hidden = false;

    } catch (error) {
        if (task === photoTask) {
            $('#form-error').textContent = error.message;
            form.elements.photo.value = '';
        }

    } finally {
        if (task === photoTask) {
            photoPending = false;
        }
    }
});

// Upload a selected photo to Spring Boot.
async function uploadPhoto(photoData) {
    // Convert the compressed data URL into a Blob.
    const photoResponse = await fetch(photoData);
    const photoBlob = await photoResponse.blob();

    const uploadForm = new FormData();

    uploadForm.append('file', photoBlob, 'item-photo.jpg');

    // Send the photo to the Java backend.
    const uploadResponse = await fetch(`${API_BASE}/photos`, {
        method: 'POST',
        body: uploadForm
    });

    if (!uploadResponse.ok) {
        throw new Error(
            await getApiError(
                uploadResponse,
                'The photo could not be uploaded.'
            )
        );
    }

    const uploadResult = await uploadResponse.json();

    if (!uploadResult.imagePath) {
        throw new Error('The backend did not return an image path.');
    }

    return uploadResult.imagePath;
}

// Submit a lost or found item report.
form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (photoPending) {
        $('#form-error').textContent =
            'Your photo is still being prepared. Please try again in a moment.';

        return;
    }

    const requiredFields = [
        'title',
        'location',
        'description',
        'contact'
    ];

    const hasEmptyField = requiredFields.some((fieldName) => {
        return !form.elements[fieldName].value.trim();
    });

    if (hasEmptyField) {
        $('#form-error').textContent =
            'Please complete all required fields with more than spaces.';

        return;
    }

    const formData = new FormData(form);
    const date = formData.get('date');

    if (date > today()) {
        $('#form-error').textContent =
            'Choose today or an earlier date.';

        return;
    }

    const type = formData.get('type');

    const endpoint = type === 'Found'
        ? '/items/found'
        : '/items/lost';

    try {
        // Step 1: Upload the photo if the user selected one.
        let imagePath = '';

        if (photo) {
            imagePath = await uploadPhoto(photo);
        }

        // Step 2: Prepare the item report.
        const itemData = {
            itemName: formData.get('title').trim(),
            category: formData.get('category'),
            description: formData.get('description').trim(),
            location: formData.get('location').trim(),
            dateReported: date,
            status: 'OPEN',
            imagePath: imagePath,
            contact: formData.get('contact').trim()
        };

        // Step 3: Submit the report to the backend.
        const response = await fetch(`${API_BASE}${endpoint}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(itemData)
        });

        if (!response.ok) {
            throw new Error(
                await getApiError(
                    response,
                    'Could not submit the report.'
                )
            );
        }

        const savedItem = await response.json();

        // Step 4: Reload all reports from MySQL.
        await loadBackendReports();

        // Step 5: Close the form and display the new report.
        $('#report-dialog').close();

        resetFilters();
        mine = true;
        render();

        $('#board').scrollIntoView({
            behavior: reduced ? 'instant' : 'smooth'
        });

        toast(`Report saved successfully! Item ID: ${savedItem.itemId}`);

    } catch (error) {
        console.error('Report submission failed:', error);

        $('#form-error').textContent =
            error.message || 'Could not submit the report. Check your backend connection and try again.';
    }
});

const preference = matchMedia('(prefers-reduced-motion: reduce)');

let reduced = preference.matches;

function setMotion(value) {
    reduced = value;

    document.documentElement.classList.toggle('no-motion', reduced);

    $('#motion').textContent = reduced
        ? 'Motion: off'
        : 'Motion: on';

    $('#motion').setAttribute('aria-pressed', String(reduced));
}

setMotion(reduced);

$('#motion').addEventListener('click', () => {
    setMotion(!reduced);
});

preference.addEventListener('change', (event) => {
    setMotion(event.matches);
});

if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });

    $$('.reveal').forEach((element) => {
        observer.observe(element);
    });

} else {
    $$('.reveal').forEach((element) => {
        element.classList.add('visible');
    });
}

let queued = false;

window.addEventListener('scroll', () => {
    if (queued || reduced) {
        return;
    }

    queued = true;

    requestAnimationFrame(() => {
        document.documentElement.style.setProperty(
            '--parallax',
            Math.min(window.scrollY * 0.08, 40) + 'px'
        );

        queued = false;
    });
}, { passive: true });

// Initial display and database loading.
render();
loadBackendReports();

if (storageWarning) {
    toast('Saved reports could not be loaded. New reports may need site storage enabled.');
}
