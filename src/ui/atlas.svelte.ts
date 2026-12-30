// Everything and the Map in the app: what is selected and shown, the full pages that open over
// the current screen, and every change you make, each as one step that can be undone.

import * as A from "../core/atlas";
import { SOURCES, sourceOf } from "../core/facts";
import { itemsOf, type Possible } from "../core/atlas";
import * as I from "../core/intel";
import { KINDS, layerOf, type Kind } from "../core/kinds";
import { boxKey, freeze, groupTitle, type Arrangement, type Grouping, type MapLayout } from "../core/maplayout";
import { sha256, uid, type Evidence, type FindingRec, type FindingStatus, type ProjectFile } from "../core/project";
import type { TrafficRec } from "../core/traffic";
import { mark, redo, remember, stepSince, undo } from "../core/undo";
import { session } from "./kept.svelte";
import { app } from "./state.svelte";

export type Layer = "net" | "web" | "people" | "social" | "company";
/** The pages that open over a screen, each on top of the last. */
export type Page =
  | { k: "item"; id: string }
  | { k: "check"; of?: string }
  | { k: "who"; by: "person" | "thing"; give?: string }
  | { k: "leaks" }
  | { k: "leave"; p: string }
  | { k: "read" }
  | { k: "find"; of: string }
  | { k: "traffic"; id?: string }
  | { k: "schedules"; id?: string };

interface Kept {
  sel: string | null;
  sheet: null | "add" | "export";
  /** Adding something that should be connected to this item, at this place. */
  addFrom: string | null;
  addAt: { x: number; y: number } | null;
  filter: string;
  q: string;
  by: string;
  mq: string;
  group: Grouping;
  locked: boolean;
  grid: boolean;
  allLinks: boolean;
  problems: boolean;
  show: Record<Layer, boolean>;
  rename: boolean;
  tkind: string;
  /** `auto`: fitted by the app, so it may fit itself again when the map changes. */
  view: { k: number; x: number; y: number; tall: boolean; auto?: boolean } | null;
}
const fresh = (): Kept => ({ sel: null, sheet: null, addFrom: null, addAt: null, filter: "home", q: "", by: "", mq: "", group: "kind", locked: true, grid: true, allLinks: false, problems: true, show: { net: true, web: true, people: true, social: true, company: true }, rename: false, tkind: "all", view: null });

/** A line on the map: part of the tree (its lower items) or a free one. */
export interface Conn {
  /** The upper or first end, then the lower or second one. */
  a: string;
  b: string;
  items: A.Item[];
  link?: A.Rel;
  /** The group it ends at, when it stands for all of it. */
  box?: { key: string; label: string; ids: string[] };
}

class AtlasUi {
  private pages = $state<Page[]>([]);
  data = $derived(A.buildAtlas(app.project));
  claims = $derived(A.openClaims(this.data, app.project.intelDismissed));
  possible = $derived(A.possible(app.project, this.data));
  /** The map as last drawn, for what depends on groups and places. */
  layout = $state.raw<MapLayout | null>(null);
  /** Which arrangement that was. */
  arrId = $state("wide-kind");

  get s(): Kept {
    return session(app.projectId, "atlas", fresh);
  }
  get = (id: string | null | undefined) => this.data.get(id);
  name = (id: string | null | undefined) => {
    const it = this.data.get(id);
    return it ? A.title(it) : "";
  };

  // ------------------------------------------------------------ pages over the screen

  get stack(): Page[] {
    return this.pages.slice(0, app.depth);
  }
  open(p: Page) {
    this.pages = [...this.stack, p];
    app.depth = this.pages.length;
  }
  /** Changes the page on top without a step back to what it was. */
  swap(p: Page) {
    this.pages = [...this.stack.slice(0, -1), p];
    app.depth = this.pages.length;
  }
  back() {
    if (app.depth) history.back();
  }
  closePages() {
    app.depth = 0;
  }

  // ------------------------------------------------------------ selecting

  select(id: string | null) {
    const s = this.s;
    if (id !== s.sel) s.rename = false;
    s.sel = id;
    s.mq = "";
  }
  /** Opens the map with this item on it. */
  onMap(id: string) {
    const it = this.get(id), s = this.s;
    if (!it) return;
    this.closePages();
    if (it.hidden) this.change("Shown on the map again", (p) => delete this.set(p, it.id).hidden, { quiet: true });
    const l = layerOf(it.kind);
    if (l !== "note") s.show[l] = true;
    app.intelSub = "map";
    app.go("intel");
    this.select(it.id);
  }

  // ------------------------------------------------------------ changes

  /** Every change goes through here: one step that can be undone, now or after a restart. */
  change(text: string, fn: (p: ProjectFile) => unknown, o: { join?: string; quiet?: boolean } = {}): boolean {
    const p = app.project;
    const before = mark(p);
    fn(p);
    const step = stepSince(before, p, text);
    if (!step) return false;
    remember(p, step, o.join);
    app.touch();
    if (!o.quiet) this.say(text, true);
    return true;
  }
  private said = 0;
  /** One message at a time: the next change replaces the last one's. */
  private say(text: string, undoable = false) {
    app.toasts = app.toasts.filter((t) => t.id !== this.said);
    this.said = app.toast(text, "info", undoable ? { label: "Undo", run: () => this.undo() } : undefined);
  }
  get canUndo() {
    return !!app.project.mapUndo?.past.length;
  }
  get canRedo() {
    return !!app.project.mapUndo?.future.length;
  }
  undo() {
    const t = undo(app.project);
    if (t) this.after(`Undone: ${t}`);
  }
  redo() {
    const t = redo(app.project);
    if (t) this.after(`Done again: ${t}`);
  }
  private after(text: string) {
    app.touch();
    if (this.s.sel && !this.get(this.s.sel) && !this.conn(this.s.sel)) this.s.sel = null;
    this.say(text);
  }

  /** What you changed about an item; made when there is nothing yet. */
  set(p: ProjectFile, id: string): A.MapSet {
    p.mapSet ??= [];
    const refs = this.get(id)?.refs ?? [id];
    const have = p.mapSet.find((x) => refs.includes(x.id));
    if (have) return have;
    p.mapSet.push({ id });
    return p.mapSet[p.mapSet.length - 1];
  }
  private made = (p: ProjectFile, id: string) => p.mapItems?.find((m) => this.get(id)?.refs.includes(m.id));

  /** Edits a field of an item. One step for a whole edit, not one per letter. */
  edit(id: string, field: "name" | "kind" | "sub" | "room" | "ip", value: string) {
    const label = { name: "Renamed", kind: "Type changed", sub: "Role changed", room: "Room changed", ip: "Address changed" }[field];
    this.change(label, (p) => {
      const m = field === "room" ? undefined : this.made(p, id);
      if (m) Object.assign(m, { [field]: value });
      else if (field !== "ip") Object.assign(this.set(p, id), { [field]: value });
    }, { quiet: true, join: `${id} ${field}` });
  }

  arr(p: ProjectFile = app.project): A.MapArr | undefined {
    return p.mapArr?.find((a) => a.id === this.arrId);
  }
  putArr(p: ProjectFile, a: Arrangement) {
    p.mapArr = [...(p.mapArr ?? []).filter((x) => x.id !== this.arrId), { ...a, id: this.arrId }];
  }
  /** Your own arrangement to change; from the first change the rest holds still. */
  private own(p: ProjectFile): A.MapArr | undefined {
    if (!this.arr(p) && this.layout) this.putArr(p, freeze(this.layout));
    return this.arr(p);
  }

  /** Saves your arrangement after a drag, Tidy up or Auto layout (null: the app's own again). */
  arrange(text: string, a: Arrangement | null, quiet = true) {
    return this.change(text, (p) => (a ? this.putArr(p, a) : (p.mapArr = (p.mapArr ?? []).filter((x) => x.id !== this.arrId))), { quiet });
  }

  /** Hangs items off something else. Groups that move as a whole keep their place. */
  private setVia(p: ProjectFile, ids: string[], via: string | null, how: A.How = "sure") {
    const a = this.arr(p), whole = a && this.layout ? this.layout.boxes.filter((b) => a.b[b.key] && b.ids.every((x) => ids.includes(x))) : [];
    for (const id of ids) {
      const n = this.get(id);
      if (!n || (via && A.isBelow(this.data, via, id))) continue;
      Object.assign(this.set(p, n.id), { via: via ?? "", how });
    }
    for (const b of whole) {
      const n = this.get(b.ids[0]);
      if (n && layerOf(n.kind) === "net") a!.b[boxKey(via, groupTitle(n, this.s.group))] ??= { ...a!.b[b.key] };
    }
  }
  via(ids: string[], via: string | null) {
    const n = this.get(ids[0]);
    if (!n) return;
    const boss = n.kind === "person";
    this.change(via ? `${boss ? "Now reports to" : "Now connected through"} ${this.name(via)}` : boss ? "Reports to nobody" : "Not connected to anything", (p) => this.setVia(p, ids, via));
  }

  /** What a selected line is, or null when something else is selected. */
  conn(sel: string | null): Conn | null {
    if (!sel || this.get(sel)) return null;
    if (sel.startsWith("k:")) {
      const l = this.data.links.find((x) => x.id === sel.slice(2));
      return l ? { a: l.a, b: l.b, items: [], link: l } : null;
    }
    if (sel.startsWith("t:")) {
      const n = this.get(sel.slice(2));
      return n?.via && this.get(n.via) ? { a: n.via, b: n.id, items: [n] } : null;
    }
    if (sel.startsWith("l:")) {
      const box = this.layout?.boxes.find((b) => b.key === sel.slice(2));
      const items = (box?.ids ?? []).map(this.get).filter((x): x is A.Item => !!x);
      return box?.parent && items.length ? { a: box.parent, b: items[0].id, items, box } : null;
    }
    return null;
  }
  box = (sel: string | null) => (sel?.startsWith("g:") ? this.layout?.boxes.find((b) => b.key === sel) : undefined);

  /** Your version of a free line: a tool's line is left alone and covered by yours. */
  private putLink(p: ProjectFile, l: A.Rel, c: Partial<A.MapLink>) {
    p.mapLinks ??= [];
    const next: A.MapLink = { id: l.id, a: l.a, b: l.b, label: l.label, how: l.how, created: Date.now(), ...c };
    const i = p.mapLinks.findIndex((x) => x.id === l.id);
    if (i >= 0) p.mapLinks[i] = { ...p.mapLinks[i], ...c };
    else p.mapLinks.push(next);
  }
  editLink(l: A.Rel, c: Partial<Pick<A.MapLink, "label" | "how">>, text: string, quiet = false) {
    this.change(text, (p) => this.putLink(p, l, c), { quiet });
  }
  private addLink(p: ProjectFile, a: string, b: string, label: string, how: A.How = "sure") {
    p.mapLinks ??= [];
    const id = uid();
    p.mapLinks.push({ id, a, b, label, how, created: Date.now() });
    return id;
  }
  private cutIn(p: ProjectFile, c: Conn) {
    if (c.link) {
      if (c.link.own && !c.link.auto) p.mapLinks = (p.mapLinks ?? []).filter((l) => l.id !== c.link!.id);
      else this.putLink(p, c.link, { cut: true });
      return;
    }
    const at = this.layout?.pos[c.b];
    if (!c.box && c.items[0].kind !== "person" && at) {
      const a = this.own(p);
      if (a) a.n[c.b] = { x: at.x, y: at.y };
    }
    this.setVia(p, c.items.map((x) => x.id), null);
  }
  /** Deletes a line. What was on its lower end stays where it is. */
  cut(sel = this.s.sel) {
    const c = this.conn(sel);
    if (!c) return;
    const t = c.link ? "Line deleted" : c.items[0].kind === "person" ? `${A.title(c.items[0])} reports to nobody now` : `${c.box ? c.box.label : A.title(c.items[0])} disconnected`;
    this.s.sel = null;
    this.change(t, (p) => this.cutIn(p, c));
  }

  /** How two items join: into the tree if one can hang off the other, else with a free line. */
  private joinPlan(a: string, b: string): { child: A.Item; top: A.Item } | null {
    const x = this.get(a), y = this.get(b);
    if (!x || !y) return null;
    const infra = (k: Kind) => layerOf(k) === "net" && RANKED[k] !== undefined;
    let child: A.Item | null = null, top: A.Item | null = null;
    if (x.kind === "person" && y.kind === "person") [child, top] = [x, y];
    else if (infra(x.kind) && infra(y.kind)) [child, top] = (RANKED[x.kind] === RANKED[y.kind] ? !y.via && x.via : RANKED[x.kind]! < RANKED[y.kind]!) ? [y, x] : [x, y];
    else if (infra(y.kind)) [child, top] = [x, y];
    else if (infra(x.kind)) [child, top] = [y, x];
    return child && top && A.fits(this.data, child, top) ? { child, top } : null;
  }
  private joinIn(p: ProjectFile, a: string, b: string): string {
    const t = this.joinPlan(a, b);
    if (t) {
      this.setVia(p, [t.child.id], t.top.id);
      return t.child.id;
    }
    return `k:${this.addLink(p, a, b, "Connected")}`;
  }
  private joinText(a: string, b: string): string {
    const t = this.joinPlan(a, b);
    if (!t) return `${this.name(a)} connected to ${this.name(b)}`;
    const was = t.child.via && t.child.via !== t.top.id;
    return `${A.title(t.child)} ${was ? "now " : ""}${t.child.kind === "person" ? "reports to" : "connects through"} ${A.title(t.top)}`;
  }
  join(a: string, b: string) {
    if (a === b) return;
    let sel = "";
    this.change(this.joinText(a, b), (p) => (sel = this.joinIn(p, a, b)));
    if (sel) this.s.sel = sel;
  }
  /** Moves one end of a line to another item: "s" is the upper or first end, "e" the other. */
  moveEnd(sel: string, end: "s" | "e", id: string) {
    const c = this.conn(sel);
    if (!c || id === c.a || id === c.b) return;
    if (c.link) {
      const l = c.link;
      this.change(`Line moved to ${this.name(id)}`, (p) => this.putLink(p, l, { [end === "s" ? "a" : "b"]: id }));
      return;
    }
    if (end === "e") {
      this.change(this.joinText(id, c.a), (p) => {
        this.cutIn(p, c);
        this.s.sel = this.joinIn(p, id, c.a);
      });
      return;
    }
    const top = this.get(id), xs = c.items.filter((x) => x.id !== id);
    if (!top || !xs.length) return;
    if (xs.every((x) => A.fits(this.data, x, top))) {
      this.change(`${c.box ? c.box.label : A.title(xs[0])} now ${xs[0].kind === "person" ? "reports to" : "connects through"} ${A.title(top)}`, (p) => this.setVia(p, xs.map((x) => x.id), id));
      if (c.box) this.s.sel = null;
    } else {
      this.s.sel = null;
      this.change(`Connected to ${A.title(top)}`, (p) => {
        this.cutIn(p, c);
        for (const x of xs) this.addLink(p, x.id, id, "Connected");
      });
    }
  }

  /** The connections the open panel is about. */
  how(c: { items: A.Item[]; link?: A.Rel }, how: A.How) {
    const text = `Marked as ${HOW[how].toLowerCase()} by you`;
    this.change(text, (p) => {
      if (c.link) this.putLink(p, c.link, { how });
      for (const x of c.items) if (x.how !== how) this.set(p, x.id).how = how;
    });
  }
  /** Back to what the tools found, for these connections only. */
  auto(c: { items: A.Item[]; link?: A.Rel }) {
    this.change("Back to what the tools found", (p) => {
      if (c.link) p.mapLinks = (p.mapLinks ?? []).filter((l) => l.id !== c.link!.id);
      const a = this.arr(p);
      for (const x of c.items) {
        const s = this.set(p, x.id);
        delete s.via;
        delete s.how;
        if (a && !(x.kind in RANKED)) delete a.n[x.id];
      }
    });
    if (this.s.sel && !this.get(this.s.sel) && !this.conn(this.s.sel)) this.s.sel = null;
  }

  /** Adds something by hand, connected to `from`, or at a place on the map. */
  add(kind: Kind, o: { from?: string | null; at?: { x: number; y: number } | null; name?: string } = {}): string {
    const id = uid(), s = this.s, sel = this.get(s.sel);
    const gate = this.data.items.find((i) => i.kind === "router") ?? this.data.items.find((i) => i.kind === "firewall");
    const via = o.from ? undefined : layerOf(kind) === "net" ? (sel && sel.kind in RANKED && sel.id !== A.INTERNET ? sel.id : gate?.id) : kind === "person" && sel?.kind === "person" ? sel.id : undefined;
    this.change(`${KINDS[kind].label} added`, (p) => {
      p.mapItems ??= [];
      p.mapItems.push({ id, kind, name: o.name ?? (kind === "note" ? "New note" : ""), created: Date.now() });
      if (via) {
        p.mapSet ??= [];
        p.mapSet.push({ id, via, how: "sure" });
      }
      if (o.at) {
        const a = this.own(p);
        if (a) a.n[id] = { ...o.at };
      }
      if (o.from) this.joinIn(p, id, o.from);
    });
    const l = layerOf(kind);
    if (l !== "note") s.show[l] = true;
    s.sheet = s.addFrom = s.addAt = null;
    s.sel = id;
    s.rename = true;
    return id;
  }
  addPerson() {
    this.open({ k: "item", id: this.add("person") });
  }
  /** Shows something picked on a full page: the same kind of page, on top. */
  pickOver(id: string) {
    this.open({ k: "item", id });
  }
  /** Whether it can be deleted: what a scan finds would come back, so that can only be hidden. */
  canRemove = (n: A.Item) => !n.device && n.kind !== "internet" && (!!n.mine || !!n.entity);
  remove(id: string) {
    const n = this.get(id);
    if (!n || !this.canRemove(n)) return;
    this.s.sel = null;
    this.change(`${A.title(n)} deleted`, (p) => {
      for (const c of this.data.items) if (c.via === n.id && c.own) this.set(p, c.id).via = n.via ?? "";
      p.mapItems = (p.mapItems ?? []).filter((m) => !n.refs.includes(m.id));
      for (const r of n.refs) if (r.startsWith("e:")) I.remove(p, r.slice(2));
      p.mapSet = (p.mapSet ?? []).filter((m) => !n.refs.includes(m.id));
      p.mapLinks = (p.mapLinks ?? []).filter((l) => !n.refs.includes(l.a) && !n.refs.includes(l.b));
      p.files = (p.files ?? []).filter((f) => !n.refs.includes(f.item));
      for (const a of p.mapArr ?? []) delete a.n[n.id];
    });
  }
  hide(id: string) {
    this.s.sel = null;
    this.change(`${this.name(id)} hidden from the map`, (p) => (this.set(p, id).hidden = true));
  }
  unhideAll() {
    this.change("Everything is shown again", (p) => {
      for (const s of p.mapSet ?? []) delete s.hidden;
    });
  }
  /** A switch between the router and what was only assumed to be plugged into it. */
  addSwitch(router: string) {
    const id = uid(), ids = this.data.items.filter((n) => n.via === router && n.how === "guess" && !n.own && !(n.kind in RANKED) && n.kind !== "phone").map((n) => n.id);
    this.change("Switch added between the router and its devices", (p) => {
      const at = this.layout?.pos[router], a = this.arr(p);
      p.mapItems ??= [];
      p.mapItems.push({ id, kind: "switch", name: "Switch", created: Date.now() });
      p.mapSet ??= [];
      p.mapSet.push({ id, via: router, how: "sure" });
      if (a && at) {
        for (const [k, q] of [...Object.entries(a.n), ...Object.entries(a.b)]) if (k !== router && q.y > at.y + 36) q.y += 126;
        a.n[id] = { x: at.x, y: at.y + 126 };
      }
      for (const x of ids) {
        const n = this.get(x)!;
        Object.assign(this.set(p, x), { via: id, how: "guess" });
        if (a) a.b[boxKey(id, groupTitle(n, this.s.group))] ??= a.b[boxKey(router, groupTitle(n, this.s.group))];
      }
      if (a) for (const k of Object.keys(a.b)) if (!a.b[k]) delete a.b[k];
    });
    this.s.sel = null;
  }

  // ------------------------------------------------------------ to check

  claimYes(c: A.Claim) {
    this.change("Confirmed by you", (p) => {
      if (c.link) this.putLink(p, c.link, { how: "sure" });
      for (const x of c.items) this.set(p, x.id).how = "sure";
    });
  }
  claimNo(c: A.Claim) {
    this.change("Removed that connection", (p) => {
      if (c.link) this.putLink(p, c.link, { cut: true });
      else this.setVia(p, c.items.map((x) => x.id), null);
    });
  }
  dismiss(key: string, text: string) {
    this.change(text, (p) => (p.intelDismissed = [...(p.intelDismissed ?? []), key]));
  }

  // ------------------------------------------------------------ who has what

  private setCarer(p: ProjectFile, thing: string, person: string) {
    const have = A.carerOf(this.data, thing);
    if (have) this.cutIn(p, { a: have.a, b: have.b, items: [], link: have });
    if (person) this.addLink(p, person, thing, A.CARE);
  }
  carer(things: string[], person: string) {
    this.change(!person ? "Nobody looks after it now" : `${this.name(person)} looks after ${things.length === 1 ? this.name(things[0]) : "all of them"}`, (p) => {
      for (const t of things) this.setCarer(p, t, person);
    });
  }
  give(person: string, thing: string, label: string) {
    this.change(`Added to ${this.name(person)}`, (p) => {
      if (label === A.CARE) this.setCarer(p, thing, person);
      else if (!this.data.links.some((l) => l.a === person && l.b === thing && l.label === label)) this.addLink(p, person, thing, label);
    });
  }
  tick(person: string, step: string, on: boolean) {
    this.change(on ? "Ticked off" : "Not done yet", (p) => {
      const s = this.set(p, person);
      s.off = [...(s.off ?? []).filter((x) => x !== step), ...(on ? [step] : [])];
    }, { quiet: true });
  }
  hand(x: A.LeaveStep, to: string) {
    this.change(`Handed to ${this.name(to)}`, (p) => (x.pick === "boss" ? this.setVia(p, [x.item.id], to) : this.setCarer(p, x.item.id, to)));
  }
  left(person: string) {
    const gone = [...A.GIVES, "Probably uses", "Posts on"];
    this.change(`${this.name(person)} marked as left`, (p) => {
      this.set(p, person).gone = true;
      for (const l of this.data.links) if (l.a === person && gone.includes(l.label)) this.cutIn(p, { a: l.a, b: l.b, items: [], link: l });
    });
  }

  // ------------------------------------------------------------ findings

  /** The items a finding is about, and the device a sign of unusual traffic is about. */
  about = (f: FindingRec) => itemsOf(this.data, f);
  trafficItem = (t: Pick<TrafficRec, "who" | "peer">) => this.data.items.find((i) => i.ip === t.who || i.from.some((s) => s.list.some(([k, v]) => (k === "Address" || k === "MAC") && v.toLowerCase() === t.who.toLowerCase())));

  /** Opens a finding in Findings. */
  toFinding(id: string) {
    const f = app.project.findings.find((x) => x.id === id);
    if (!f) return;
    Object.assign(findingsUi(), { filter: f.status, q: "", selected: id });
    app.go("findings");
  }
  private addFindingRec(f: Partial<FindingRec> & Pick<FindingRec, "title" | "severity" | "source">, text: string) {
    const now = Date.now(), rec: FindingRec = { id: uid(), status: "open", target: "", detail: "", fix: "", evidence: [], created: now, updated: now, ...f };
    this.change(text, (p) => (p.findings = [rec, ...p.findings]));
    return rec.id;
  }
  newFinding(n?: A.Item) {
    const id = this.addFindingRec({ title: "New finding", severity: "medium", source: "manual", target: n ? (n.ip ?? n.name) : "", item: n?.id }, "Finding added");
    this.toFinding(id);
  }
  async makeFinding(x: Possible) {
    const s = I.suggestions(app.project).find((y) => y.id === x.id);
    if (s) {
      const f = I.toFinding(app.project, s);
      return this.addFindingRec({ ...f, item: x.item }, "Added to Findings");
    }
    const from = (app.project.toolFacts ?? []).find((f) => f.tool === x.tool && f.target === x.target);
    const text = [x.detail, ...(from?.list ?? []).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join("\n");
    const evidence: Evidence[] = [{ tool: sourceOf(x.tool).label, time: x.at ?? Date.now(), text, sha256: await sha256(text) }];
    return this.addFindingRec({ title: x.title, severity: x.severity, detail: x.detail, fix: x.fix, cwe: x.cwe, target: x.target, item: x.item, source: x.id.split("@")[0], evidence }, "Added to Findings");
  }
  traffic(t: TrafficRec, state: TrafficRec["state"], text: string) {
    this.change(text, (p) => {
      const r = p.traffic?.find((y) => y.id === t.id);
      if (r) r.state = state;
    });
  }
  async trafficFinding(t: TrafficRec) {
    const n = this.trafficItem(t), who = n ? A.title(n) : t.who;
    const text = t.packets.map(([at, proto, what]) => `${new Date(at).toLocaleString("en-GB")}  ${proto}  ${what}`).join("\n");
    const evidence: Evidence[] = [{ tool: "Packet capture", time: t.at, text, sha256: await sha256(text) }];
    const now = Date.now(), rec: FindingRec = { id: uid(), status: "open", title: `${who}: ${t.title[0].toLowerCase()}${t.title.slice(1)}`, severity: t.sev, target: n?.ip ?? t.who, item: n?.id, detail: t.why, fix: t.fix, source: `traffic.${t.id}`, evidence, created: now, updated: now };
    this.change("Added to Findings with its packets", (p) => {
      p.findings = [rec, ...p.findings];
      const r = p.traffic?.find((y) => y.id === t.id);
      if (r) r.state = "finding";
    });
  }

  finding(id: string, c: Partial<FindingRec>, text: string, quiet = false, join?: string) {
    this.change(text, (p) => {
      const f = p.findings.find((x) => x.id === id);
      if (f) Object.assign(f, c, { updated: Date.now() });
    }, { quiet, join });
  }
  /** Uses one of two answers that don't match: it's noted as yours, which comes before the tools. */
  settle(c: { item: A.Item; key: string; old: { v: string } }, use: string) {
    this.change(`Using ${use}`, (p) => {
      p.intelDismissed = [...(p.intelDismissed ?? []), `c:${c.item.id}:${c.key}:${c.old.v}`];
      const s = this.set(p, c.item.id);
      s.use = { ...s.use, [c.key]: use };
    });
  }
}

export interface FindingsUi {
  filter: "all" | FindingStatus;
  q: string;
  selected: string | null;
}
export const findingsUi = () => session<FindingsUi>(app.projectId, "findings", () => ({ filter: "open", q: "", selected: null }));

const RANKED: Partial<Record<Kind, number>> = { internet: 0, isp: 1, firewall: 2, router: 3, switch: 4, ap: 5 };
export const HOW = { sure: "Confirmed", guess: "Assumed" } as const;
export const toolLabel = (t: string) => sourceOf(t).label;
export const toolIcon = (t: string) => sourceOf(t).icon;
export { SOURCES };
export const atlas = new AtlasUi();
