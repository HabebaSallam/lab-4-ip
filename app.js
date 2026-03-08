class TaskModel {
  constructor(storageKey = 'todolist') {
    this.storageKey = storageKey;
    this.tasks = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return [];
      return JSON.parse(raw);
    } catch (e) {
      console.error('load error', e);
      return [];
    }
  }

  save() {
    localStorage.setItem(this.storageKey, JSON.stringify(this.tasks));
  }

  add(text) {
    const task = {
      id: Date.now().toString(),
      text: text.trim(),
      done: false,
      createdAt: new Date().toISOString()
    };
    this.tasks.push(task);
    this.save();
    return task;
  }

  update(id, patch) {
    const t = this.tasks.find(x => x.id === id);
    if (!t) return null;
    Object.assign(t, patch);
    this.save();
    return t;
  }

  remove(id) {
    this.tasks = this.tasks.filter(x => x.id !== id);
    this.save();
  }
}

class TaskView {
  constructor(listEl) {
    this.listEl = listEl;
  }

  formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleString();
  }

  createTaskElement(task) {
    const li = document.createElement('li');
    li.className = 'task';
    li.dataset.id = task.id;

    const checkbox = document.createElement('button');
    checkbox.className = 'checkbox';
    checkbox.title = 'toggle completed';
    checkbox.innerText = task.done ? '✅' : '◻️';

    const title = document.createElement('div');
    title.className = 'title';

    const txt = document.createElement('div');
    txt.className = 'txt' + (task.done ? ' completed' : '');
    txt.innerText = task.text;

    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.innerText = 'Created: ' + this.formatDate(task.createdAt);

    title.appendChild(txt);
    title.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'icon-btn edit';
    editBtn.title = 'edit';
    editBtn.innerText = '✏️';

    const delBtn = document.createElement('button');
    delBtn.className = 'icon-btn del';
    delBtn.title = 'delete';
    delBtn.innerText = '❌';

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    li.appendChild(checkbox);
    li.appendChild(title);
    li.appendChild(actions);

    return li;
  }

  renderList(tasks) {
    this.listEl.innerHTML = '';
    const frag = document.createDocumentFragment();
    tasks.forEach(t => frag.appendChild(this.createTaskElement(t)));
    this.listEl.appendChild(frag);
  }

  
  addTask(task) {
    const el = this.createTaskElement(task);
    this.listEl.prepend(el);
  }

 
  remove(el, cb) {
    if (el.parentNode) el.parentNode.removeChild(el);
    if (cb) cb();
  }
}

class Controller {
  constructor(model, view) {
    this.model = model;
    this.view = view;
    this.filter = 'all';
    this.sort = 'new';

    this.cacheEls();
    this.bind();
    this.refresh();
  }

  cacheEls() {
    this.input = document.getElementById('newTask');
    this.list = document.getElementById('taskList');
    this.filterBtns = document.querySelectorAll('.filters button');
    this.sortSel = document.getElementById('sortSelect');
  }

  bind() {
    this.input.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const v = this.input.value.trim();
        if (v) {
          const t = this.model.add(v);
          this.view.addTask(t);
          this.input.value = '';
        }
      }
    });

    this.list.addEventListener('click', e => {
      const li = e.target.closest('li.task');
      if (!li) return;
      const id = li.dataset.id;

      if (e.target.closest('.checkbox')) {
        const task = this.model.tasks.find(x => x.id === id);
        const newDone = !task.done;
        this.model.update(id, { done: newDone });

        const chk = li.querySelector('.checkbox');
        chk.innerText = newDone ? '✅' : '◻️';
        const txt = li.querySelector('.txt');
        txt.classList.toggle('completed', newDone);
        return;
      }

      if (e.target.closest('.del')) {
        this.view.remove(li, () => this.model.remove(id));
        return;
      }

      if (e.target.closest('.edit')) {
        this.startEdit(li, id);
        return;
      }
    });

    this.filterBtns.forEach(btn =>
      btn.addEventListener('click', e => {
        this.filterBtns.forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.filter = e.currentTarget.dataset.filter;
        this.refresh();
      })
    );

    this.sortSel.addEventListener('change', e => {
      this.sort = e.target.value;
      this.refresh();
    });
  }

  startEdit(li, id) {
    const txtEl = li.querySelector('.txt');
    const old = txtEl.innerText;
    const input = document.createElement('input');
    input.className = 'edit-input';
    input.value = old;
    txtEl.replaceWith(input);
    input.focus();
    input.setSelectionRange(0, input.value.length);

    const commit = () => {
      const val = input.value.trim();
      if (val) this.model.update(id, { text: val });
      const newTxt = document.createElement('div');
      newTxt.className = 'txt';
      const task = this.model.tasks.find(x => x.id === id) || {};
      if (task.done) newTxt.classList.add('completed');
      newTxt.innerText = task.text || val || old;
      input.replaceWith(newTxt);
    };

    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') commit();
      if (e.key === 'Escape') {
        input.value = old;
        commit();
      }
    });
    input.addEventListener('blur', commit);
  }

  getVisibleTasks() {
    let tasks = [...this.model.tasks];
    if (this.filter === 'active') tasks = tasks.filter(t => !t.done);
    if (this.filter === 'completed') tasks = tasks.filter(t => t.done);

    if (this.sort === 'az') tasks.sort((a, b) => a.text.localeCompare(b.text));
    else tasks.sort((a, b) => Number(b.id) - Number(a.id));
    return tasks;
  }

  refresh() {
    const tasks = this.getVisibleTasks();
    this.view.renderList(tasks);
  }
}

// bootstrap
const model = new TaskModel();
const view = new TaskView(document.getElementById('taskList'));
const app = new Controller(model, view);

// auto-refresh on localStorage changes (another tab)
window.addEventListener('storage', () => {
  model.tasks = model.load();
  app.refresh();
});
