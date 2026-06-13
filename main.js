import './style.css'

const API_URL = 'http://localhost:5000/api/courses'

let courses = []
let editingId = null

document.querySelector('#app').innerHTML = `
  <header class="app-header">
    <div class="header-content">
      <h1>CodeCraftHub</h1>
      <p>Your Learning Management Platform</p>
    </div>
  </header>

  <main class="main-content">
    <section class="form-section">
      <h2 id="form-title">Add New Course</h2>
      <form id="course-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label for="course-name">Course Name <span class="required">*</span></label>
            <input type="text" id="course-name" placeholder="Enter course name" required />
          </div>
          <div class="form-group">
            <label for="course-target-date">Target Date <span class="required">*</span></label>
            <input type="date" id="course-target-date" required />
          </div>
          <div class="form-group">
            <label for="course-status">Status <span class="required">*</span></label>
            <select id="course-status" required>
              <option value="">Select status</option>
              <option value="Not Started">Not Started</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div class="form-group full-width">
            <label for="course-description">Description <span class="required">*</span></label>
            <textarea id="course-description" rows="3" placeholder="Enter course description" required></textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary" id="submit-btn">Add Course</button>
          <button type="button" class="btn btn-secondary" id="cancel-btn" style="display:none">Cancel</button>
        </div>
      </form>
    </section>

    <section class="courses-section">
      <div class="section-header">
        <h2>Your Courses</h2>
        <span id="course-count" class="badge">0 courses</span>
      </div>
      <div id="loading" class="loading" style="display:none">
        <div class="spinner"></div>
        <p>Loading courses...</p>
      </div>
      <div id="error-container" class="error-message" style="display:none"></div>
      <div id="success-container" class="success-message" style="display:none"></div>
      <div id="empty-state" class="empty-state" style="display:none">
        <p>No courses found. Add your first course above!</p>
      </div>
      <div id="courses-grid" class="courses-grid"></div>
    </section>
  </main>

  <div id="modal-overlay" class="modal-overlay" style="display:none">
    <div class="modal">
      <div class="modal-header">
        <h3 id="modal-title">Edit Course</h3>
        <button class="modal-close" id="modal-close">&times;</button>
      </div>
      <form id="modal-form" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label for="modal-name">Course Name <span class="required">*</span></label>
            <input type="text" id="modal-name" required />
          </div>
          <div class="form-group">
            <label for="modal-target-date">Target Date <span class="required">*</span></label>
            <input type="date" id="modal-target-date" required />
          </div>
          <div class="form-group">
            <label for="modal-status">Status <span class="required">*</span></label>
            <select id="modal-status" required>
              <option value="">Select status</option>
              <option value="Not Started">Not Started</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
          <div class="form-group full-width">
            <label for="modal-description">Description <span class="required">*</span></label>
            <textarea id="modal-description" rows="3" required></textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">Save Changes</button>
          <button type="button" class="btn btn-secondary" id="modal-cancel">Cancel</button>
        </div>
      </form>
    </div>
  </div>
`

const els = {
    form: document.getElementById('course-form'),
    name: document.getElementById('course-name'),
    description: document.getElementById('course-description'),
    targetDate: document.getElementById('course-target-date'),
    status: document.getElementById('course-status'),
    submitBtn: document.getElementById('submit-btn'),
    cancelBtn: document.getElementById('cancel-btn'),
    formTitle: document.getElementById('form-title'),
    loading: document.getElementById('loading'),
    errorContainer: document.getElementById('error-container'),
    successContainer: document.getElementById('success-container'),
    emptyState: document.getElementById('empty-state'),
    coursesGrid: document.getElementById('courses-grid'),
    courseCount: document.getElementById('course-count'),
    modalOverlay: document.getElementById('modal-overlay'),
    modalForm: document.getElementById('modal-form'),
    modalTitle: document.getElementById('modal-title'),
    modalName: document.getElementById('modal-name'),
    modalDescription: document.getElementById('modal-description'),
    modalTargetDate: document.getElementById('modal-target-date'),
    modalStatus: document.getElementById('modal-status'),
    modalClose: document.getElementById('modal-close'),
    modalCancel: document.getElementById('modal-cancel'),
}

function showLoading(show) {
    els.loading.style.display = show ? 'flex' : 'none'
}

function showError(msg) {
    els.errorContainer.textContent = msg
    els.errorContainer.style.display = msg ? 'block' : 'none'
    if (msg) setTimeout(() => { els.errorContainer.style.display = 'none' }, 5000)
}

function showSuccess(msg) {
    els.successContainer.textContent = msg
    els.successContainer.style.display = msg ? 'block' : 'none'
    if (msg) setTimeout(() => { els.successContainer.style.display = 'none' }, 3000)
}

function validateForm(name, description, targetDate, status) {
    if (!name.trim()) return 'Course name is required.'
    if (!description.trim()) return 'Description is required.'
    if (!targetDate) return 'Target date is required.'
    if (!status) return 'Status is required.'
    return null
}

function formatDate(dateStr) {
    if (!dateStr) return 'N/A'
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

function statusClass(status) {
    switch (status) {
        case 'Completed': return 'status-completed'
        case 'In Progress': return 'status-progress'
        case 'Not Started': return 'status-notstarted'
        default: return ''
    }
}

async function apiCall(url, options = {}) {
    const res = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
        ...options,
    })
    if (!res.ok) {
        const err = await res.json().catch(() => ({ message: 'Request failed' }))
        throw new Error(err.message || `HTTP ${res.status}`)
    }
    if (res.status === 204) return null
    return res.json()
}

function renderCourses() {
    if (courses.length === 0) {
        els.emptyState.style.display = 'block'
        els.coursesGrid.innerHTML = ''
        els.courseCount.textContent = '0 courses'
        return
    }
    els.emptyState.style.display = 'none'
    els.courseCount.textContent = `${courses.length} course${courses.length !== 1 ? 's' : ''}`
    els.coursesGrid.innerHTML = courses.map(c => `
    <div class="course-card" data-id="${c.id}">
      <div class="card-header">
        <h3 class="card-title">${escapeHtml(c.name)}</h3>
        <span class="status-badge ${statusClass(c.status)}">${escapeHtml(c.status)}</span>
      </div>
      <p class="card-description">${escapeHtml(c.description)}</p>
      <div class="card-meta">
        <span>Target: ${formatDate(c.target_date)}</span>
        <span>Created: ${formatDate(c.created_at)}</span>
      </div>
      <div class="card-actions">
        <button class="btn btn-edit" onclick="window.__editCourse(${c.id})">Edit</button>
        <button class="btn btn-delete" onclick="window.__deleteCourse(${c.id})">Remove</button>
      </div>
    </div>
  `).join('')
}

function escapeHtml(str) {
    if (!str) return ''
    const div = document.createElement('div')
    div.textContent = str
    return div.innerHTML
}

async function fetchCourses() {
    showLoading(true)
    showError('')
    try {
        courses = await apiCall(API_URL)
        renderCourses()
    } catch (err) {
        showError('Failed to load courses: ' + err.message)
        courses = []
        renderCourses()
    } finally {
        showLoading(false)
    }
}

async function createCourse(data) {
    showLoading(true)
    showError('')
    try {
        const course = await apiCall(API_URL, { method: 'POST', body: JSON.stringify(data) })
        courses.push(course)
        renderCourses()
        showSuccess('Course added successfully!')
        return true
    } catch (err) {
        showError('Failed to add course: ' + err.message)
        return false
    } finally {
        showLoading(false)
    }
}

async function updateCourse(id, data) {
    showLoading(true)
    showError('')
    try {
        const updated = await apiCall(`${API_URL}/${id}`, { method: 'PUT', body: JSON.stringify(data) })
        const idx = courses.findIndex(c => c.id === id)
        if (idx !== -1) courses[idx] = updated
        renderCourses()
        showSuccess('Course updated successfully!')
        return true
    } catch (err) {
        showError('Failed to update course: ' + err.message)
        return false
    } finally {
        showLoading(false)
    }
}

async function deleteCourse(id) {
    showLoading(true)
    showError('')
    try {
        await apiCall(`${API_URL}/${id}`, { method: 'DELETE' })
        courses = courses.filter(c => c.id !== id)
        renderCourses()
        showSuccess('Course deleted successfully!')
    } catch (err) {
        showError('Failed to delete course: ' + err.message)
    } finally {
        showLoading(false)
    }
}

function resetForm() {
    els.form.reset()
    editingId = null
    els.formTitle.textContent = 'Add New Course'
    els.submitBtn.textContent = 'Add Course'
    els.cancelBtn.style.display = 'none'
}

// Inline edit via form at top
function startInlineEdit(course) {
    editingId = course.id
    els.name.value = course.name
    els.description.value = course.description
    els.targetDate.value = course.target_date
    els.status.value = course.status
    els.formTitle.textContent = 'Edit Course'
    els.submitBtn.textContent = 'Update Course'
    els.cancelBtn.style.display = 'inline-block'
    els.form.scrollIntoView({ behavior: 'smooth' })
}

// Modal edit
function openModal(course) {
    editingId = course.id
    els.modalName.value = course.name
    els.modalDescription.value = course.description
    els.modalTargetDate.value = course.target_date
    els.modalStatus.value = course.status
    els.modalTitle.textContent = 'Edit Course'
    els.modalOverlay.style.display = 'flex'
}

function closeModal() {
    els.modalOverlay.style.display = 'none'
    editingId = null
}

// Expose to onclick handlers
window.__editCourse = (id) => {
    const course = courses.find(c => c.id === id)
    if (course) openModal(course)
}

window.__deleteCourse = async (id) => {
    if (!confirm('Are you sure you want to remove this course?')) return
    await deleteCourse(id)
}

// Form submit (add or update inline)
els.form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const name = els.name.value
    const description = els.description.value
    const target_date = els.targetDate.value
    const status = els.status.value

    const err = validateForm(name, description, target_date, status)
    if (err) { showError(err); return }

    const data = { name: name.trim(), description: description.trim(), target_date, status }

    if (editingId) {
        const ok = await updateCourse(editingId, data)
        if (ok) resetForm()
    } else {
        const ok = await createCourse(data)
        if (ok) resetForm()
    }
})

els.cancelBtn.addEventListener('click', resetForm)

// Modal form submit
els.modalForm.addEventListener('submit', async (e) => {
    e.preventDefault()
    const name = els.modalName.value
    const description = els.modalDescription.value
    const target_date = els.modalTargetDate.value
    const status = els.modalStatus.value

    const err = validateForm(name, description, target_date, status)
    if (err) { showError(err); return }

    const data = { name: name.trim(), description: description.trim(), target_date, status }
    const ok = await updateCourse(editingId, data)
    if (ok) closeModal()
})

els.modalClose.addEventListener('click', closeModal)
els.modalCancel.addEventListener('click', closeModal)
els.modalOverlay.addEventListener('click', (e) => {
    if (e.target === els.modalOverlay) closeModal()
})

// Initial load
fetchCourses()
