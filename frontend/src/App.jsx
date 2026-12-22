import { useEffect, useMemo, useState } from "react";
import api from "./api";

const emptyForm = {
  namaNasabah: "",
  alamat: "",
  noTelepon: "",
  jenisSampah: "plastik",
  beratKg: "",
  hargaPerKg: "",
  tanggalSetor: new Date().toISOString().slice(0, 10)
};

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("bankSampahUser") || "null"); }
    catch { return null; }
  });
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ nama: "", email: "", password: "", konfirmasiPassword: "" });
  const [form, setForm] = useState(emptyForm);
  const [items, setItems] = useState([]);
  const [wasteTypes, setWasteTypes] = useState([]);
  const [newType, setNewType] = useState("");
  const [editingTypeId, setEditingTypeId] = useState(null);
  const [typeForm, setTypeForm] = useState({ namaJenis: "", keterangan: "", hargaPerKg: "" });
  const [weightRange, setWeightRange] = useState("1-5");
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("semua");

  const totalBerat = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.beratKg || 0), 0),
    [items]
  );
  const selectedWasteType = wasteTypes.find(type => type.namaJenis === form.jenisSampah);
  const pricePerKg = Number(selectedWasteType?.hargaPerKg || 0);
  const totalHarga = Number(form.beratKg || 0) * pricePerKg;
  const weightRanges = Array.from({ length: 20 }, (_, index) => {
    const start = index * 5 + 1;
    return { value: `${start}-${start + 4}`, label: `${start}-${start + 4} kg`, start, end: start + 4 };
  });
  const activeRange = weightRanges.find(range => range.value === weightRange) || weightRanges[0];
  const weightChoices = Array.from(
    { length: activeRange.end - activeRange.start + 1 },
    (_, index) => activeRange.start + index
  );

  async function loadWasteTypes() {
    try {
      const response = await api.get("/waste-types");
      setWasteTypes(response.data.data || []);
    } catch (error) {
      setMessage(error.response?.data?.message || "Gagal mengambil jenis sampah.");
    }
  }

  async function addWasteType(event) {
    event.preventDefault();
    if (!user) return setMessage("Login terlebih dahulu untuk menambahkan jenis sampah.");
    try {
      const response = await api.post("/waste-types", { namaJenis: newType.trim() });
      setMessage(response.data.message);
      const createdName = newType.trim().toLowerCase();
      setNewType("");
      await loadWasteTypes();
      setForm(current => ({ ...current, jenisSampah: createdName }));
    } catch (error) {
      setMessage(error.response?.data?.message || "Gagal menambahkan jenis sampah.");
    }
  }

  function startEditWasteType(type) {
    if (user?.role !== "admin") return;
    setEditingTypeId(type._id);
    setTypeForm({
      namaJenis: type.namaJenis,
      keterangan: type.keterangan || "",
      hargaPerKg: String(type.hargaPerKg ?? 0)
    });
  }

  async function saveWasteType(event) {
    event.preventDefault();
    if (user?.role !== "admin" || !editingTypeId) return;
    try {
      const response = await api.put(`/waste-types/${editingTypeId}`, {
        namaJenis: typeForm.namaJenis,
        keterangan: typeForm.keterangan,
        hargaPerKg: Number(typeForm.hargaPerKg)
      });
      setMessage(response.data.message);
      setEditingTypeId(null);
      setTypeForm({ namaJenis: "", keterangan: "", hargaPerKg: "" });
      await loadWasteTypes();
    } catch (error) {
      setMessage(error.response?.data?.message || "Gagal memperbarui jenis sampah.");
    }
  }

  async function deleteWasteType(type) {
    if (!user) {
      setMessage("Silakan login terlebih dahulu untuk menghapus jenis sampah.");
      return;
    }
    const yakin = window.confirm(`Hapus jenis sampah "${type.namaJenis}"?`);
    if (!yakin) return;

    try {
      const response = await api.delete(`/waste-types/${type._id}`);
      setMessage(response.data.message);
      const responseTypes = await api.get("/waste-types");
      const remainingTypes = responseTypes.data.data || [];
      setWasteTypes(remainingTypes);
      if (form.jenisSampah === type.namaJenis) {
        setForm(current => ({ ...current, jenisSampah: remainingTypes[0]?.namaJenis || "", beratKg: "" }));
      }
      if (filter === type.namaJenis) setFilter("semua");
    } catch (error) {
      setMessage(error.response?.data?.message || "Gagal menghapus jenis sampah.");
    }
  }

  async function loadItems() {
    try {
      const params = filter === "semua" ? {} : { jenisSampah: filter };
      const response = await api.get("/waste-deposits", { params });
      setItems(response.data.data || []);
    } catch (error) {
      setMessage(error.response?.data?.message || "Gagal mengambil data setoran.");
    }
  }

  useEffect(() => { loadWasteTypes(); }, []);
  useEffect(() => { if (user) loadItems(); else setItems([]); }, [filter, user?._id]);

  function logout() {
    localStorage.removeItem("bankSampahToken");
    localStorage.removeItem("bankSampahUser");
    setUser(null);
    setItems([]);
    setMessage("Kamu sudah logout.");
  }

  async function submitAuth(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      if (authMode === "register") {
        const response = await api.post("/auth/register", authForm);
        setMessage(response.data.message + " Silakan login.");
        setAuthMode("login");
        setAuthForm({ nama: "", email: authForm.email, password: "", konfirmasiPassword: "" });
      } else {
        const response = await api.post("/auth/login", {
          email: authForm.email,
          password: authForm.password
        });
        localStorage.setItem("bankSampahToken", response.data.token);
        localStorage.setItem("bankSampahUser", JSON.stringify(response.data.data));
        setUser(response.data.data);
        setMessage("Login berhasil.");
      }
    } catch (error) {
      setMessage(error.response?.data?.message || "Tidak dapat menghubungi server.");
    } finally {
      setBusy(false);
    }
  }

  async function submitDeposit(event) {
    event.preventDefault();
    if (!user) {
      setMessage("Silakan login terlebih dahulu untuk menambah atau mengubah data.");
      return;
    }
    setBusy(true);
    setMessage("");
    const payload = {
      ...form,
      beratKg: Number(form.beratKg)
    };
    delete payload.hargaPerKg;
    try {
      if (editingId) {
        await api.put(`/waste-deposits/${editingId}`, payload);
        setMessage("Data setoran berhasil diperbarui.");
      } else {
        await api.post("/waste-deposits", payload);
        setMessage("Data setoran berhasil ditambahkan.");
      }
      setForm(emptyForm);
      setEditingId(null);
      await loadItems();
    } catch (error) {
      setMessage(error.response?.data?.message || "Gagal menyimpan data.");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(item) {
    if (!user) return setMessage("Login terlebih dahulu untuk mengubah data.");
    setEditingId(item._id);
    const rangeStart = Math.floor((Number(item.beratKg) - 1) / 5) * 5 + 1;
    setWeightRange(`${rangeStart}-${rangeStart + 4}`);
    setForm({
      namaNasabah: item.nasabah?.namaNasabah || "",
      alamat: item.nasabah?.alamat || "",
      noTelepon: item.nasabah?.noTelepon || "",
      jenisSampah: item.jenisSampah,
      beratKg: String(item.beratKg),
      hargaPerKg: "",
      tanggalSetor: item.tanggalSetor ? item.tanggalSetor.slice(0, 10) : ""
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }


  async function updatePickupStatus(item) {
    if (user?.role !== "admin") return;
    const nextStatus = item.statusPengambilan === "Sudah Diambil" ? "Belum Diambil" : "Sudah Diambil";
    try {
      const response = await api.patch(`/waste-deposits/${item._id}/status-pengambilan`, {
        statusPengambilan: nextStatus
      });
      setMessage(response.data.message);
      await loadItems();
    } catch (error) {
      setMessage(error.response?.data?.message || "Gagal memperbarui status pengambilan.");
    }
  }

  async function deleteItem(id) {
    if (user?.role !== "admin") return setMessage("Hanya admin yang dapat menghapus data.");
    if (!window.confirm("Yakin ingin menghapus data setoran ini?")) return;
    try {
      await api.delete(`/waste-deposits/${id}`);
      setMessage("Data setoran berhasil dihapus.");
      await loadItems();
    } catch (error) {
      setMessage(error.response?.data?.message || "Gagal menghapus data.");
    }
  }

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand"><div className="brand-icon">♻</div><div><strong>Bank Sampah</strong><small>Kelola setoran dengan mudah</small></div></div>
        <div className="account">
          {user ? <><span>{user.nama} · {user.role}</span><button className="button light" onClick={logout}>Logout</button></> : <span>Belum login</span>}
        </div>
      </header>

      <main className="container">
        <section className="hero">
          <div><p className="eyebrow">SISTEM INFORMASI BANK SAMPAH</p><h1>Catat Setoran Sampah,<br /><span>Mulai dari Sini.</span></h1><p>Kelola data nasabah dan setoran sampah dalam satu aplikasi.</p></div>
          <div className="hero-mark">♻</div>
        </section>

        {message && <div className="notice">{message}<button onClick={() => setMessage("")}>×</button></div>}

        {!user && <section className="panel auth-panel">
          <div className="section-heading"><div><p className="eyebrow">AKUN PENGGUNA</p><h2>{authMode === "login" ? "Login" : "Buat akun"}</h2></div>
            <div className="tabs"><button className={authMode === "login" ? "active" : ""} onClick={() => setAuthMode("login")}>Login</button><button className={authMode === "register" ? "active" : ""} onClick={() => setAuthMode("register")}>Register</button></div>
          </div>
          <form className="auth-form" onSubmit={submitAuth}>
            {authMode === "register" && <label>Nama<input required value={authForm.nama} onChange={e => setAuthForm({...authForm, nama:e.target.value})} placeholder="Nama lengkap" /></label>}
            <label>Email<input required type="email" value={authForm.email} onChange={e => setAuthForm({...authForm, email:e.target.value})} placeholder="nama@email.com" /></label>
            <label>Password<input required type="password" minLength="6" value={authForm.password} onChange={e => setAuthForm({...authForm, password:e.target.value})} placeholder="Minimal 6 karakter" /></label>
            {authMode === "register" && <label>Konfirmasi password<input required type="password" value={authForm.konfirmasiPassword} onChange={e => setAuthForm({...authForm, konfirmasiPassword:e.target.value})} /></label>}
            <button className="button primary" disabled={busy}>{busy ? "Memproses..." : authMode === "login" ? "Login" : "Daftar akun"}</button>
          </form>
          <p className="hint">Pendaftaran menghasilkan akun pengguna biasa. Akun admin dibuat melalui perintah khusus di backend.</p>
        </section>}

        <section className="stats">
          <div className="stat-card"><span>Total data tampil</span><strong>{items.length}</strong><small>Data setoran</small></div>
          <div className="stat-card"><span>Total berat tampil</span><strong>{totalBerat.toLocaleString("id-ID")} <i>kg</i></strong><small>Jumlah berat setoran</small></div>
          <div className="stat-card"><span>Status akun</span><strong className="status">{user ? user.role : "Publik"}</strong><small>{user ? "Sudah login" : "Login untuk mengelola data"}</small></div>
        </section>

        {user && <section className="panel">
          <div className="section-heading"><div><p className="eyebrow">MASTER DATA</p><h2>Jenis sampah</h2></div></div>
          <form className="type-form" onSubmit={addWasteType}>
            <label>Tambah jenis sampah baru<input required maxLength="50" value={newType} onChange={e => setNewType(e.target.value)} placeholder="Contoh: kardus, besi, minyak jelantah" /></label>
            <button className="button primary">Tambah jenis</button>
          </form>
          <div className="type-list">
            {wasteTypes.map(type => (
              <div className="type-row" key={type._id}>
                <div><strong>{type.namaJenis}</strong><small>Harga: {Number(type.hargaPerKg || 0) > 0 ? `Rp ${Number(type.hargaPerKg).toLocaleString("id-ID")}/kg` : "Belum diatur admin"}</small></div>
                <div className="type-actions">
                  {user?.role === "admin" && <button type="button" className="text-button" onClick={() => startEditWasteType(type)}>Edit / atur harga</button>}
                  <button type="button" className="type-delete" onClick={() => deleteWasteType(type)} aria-label={`Hapus ${type.namaJenis}`} title="Hapus jenis sampah">×</button>
                </div>
              </div>
            ))}
          </div>
          {user?.role === "admin" && editingTypeId && <form className="type-edit-form" onSubmit={saveWasteType}>
            <h3>Edit jenis sampah dan harga</h3>
            <label>Nama jenis<input required maxLength="50" value={typeForm.namaJenis} onChange={e => setTypeForm({ ...typeForm, namaJenis: e.target.value })} /></label>
            <label>Keterangan<input value={typeForm.keterangan} onChange={e => setTypeForm({ ...typeForm, keterangan: e.target.value })} placeholder="Keterangan (opsional)" /></label>
            <label>Harga per kg (Rp)<input required type="number" min="0" step="1" value={typeForm.hargaPerKg} onChange={e => setTypeForm({ ...typeForm, hargaPerKg: e.target.value })} /></label>
            <div className="form-actions"><button className="button primary">Simpan pengaturan</button><button type="button" className="button light" onClick={() => setEditingTypeId(null)}>Batal</button></div>
          </form>}
          <p className="hint">Semua pengguna yang login dapat menambah dan menghapus jenis sampah. Hanya admin yang dapat mengedit nama dan mengatur harga per kg. Jenis yang sudah digunakan pada setoran tidak dapat dihapus.</p>
        </section>}

        {user && <section className="panel">
          <div className="section-heading"><div><p className="eyebrow">FORMULIR SETORAN</p><h2>{editingId ? "Edit data setoran" : "Tambah setoran baru"}</h2></div></div>
          <form className="deposit-form" onSubmit={submitDeposit}>
            <label>Nama nasabah<input required value={form.namaNasabah} onChange={e => setForm({...form,namaNasabah:e.target.value})} /></label>
            <label>No. telepon<input value={form.noTelepon} onChange={e => setForm({...form,noTelepon:e.target.value})} /></label>
            <label className="wide">Alamat<input value={form.alamat} onChange={e => setForm({...form,alamat:e.target.value})} /></label>
            <label>Jenis sampah<select value={form.jenisSampah} onChange={e => setForm({...form,jenisSampah:e.target.value})}>{wasteTypes.map(type => <option key={type._id} value={type.namaJenis}>{type.namaJenis}</option>)}</select></label>
            <label>Rentang berat
              <select value={weightRange} onChange={e => {
                const nextRange = weightRanges.find(range => range.value === e.target.value) || weightRanges[0];
                setWeightRange(e.target.value);
                setForm(current => ({ ...current, beratKg: String(nextRange.start) }));
              }}>
                {weightRanges.map(range => <option key={range.value} value={range.value}>{range.label}</option>)}
              </select>
            </label>
            <label>Berat sebenarnya (kg)
              <select required value={form.beratKg} onChange={e => setForm({ ...form, beratKg: e.target.value })}>
                <option value="">Pilih berat</option>
                {weightChoices.map(weight => <option key={weight} value={weight}>{weight} kg</option>)}
              </select>
            </label>
            <label>Harga per kg (otomatis)
              <input readOnly value={pricePerKg > 0 ? `Rp ${pricePerKg.toLocaleString("id-ID")}` : "Belum diatur admin"} />
            </label>
            <label>Total harga (otomatis)
              <input readOnly value={pricePerKg > 0 && form.beratKg ? `Rp ${totalHarga.toLocaleString("id-ID")}` : "—"} />
            </label>
            <label>Tanggal setor<input required type="date" value={form.tanggalSetor} onChange={e => setForm({...form,tanggalSetor:e.target.value})} /></label>
            <div className="form-actions"><button className="button primary" disabled={busy || !form.beratKg || pricePerKg <= 0}>{busy ? "Menyimpan..." : editingId ? "Simpan perubahan" : "Tambah data"}</button>{editingId && <button type="button" className="button light" onClick={() => {setEditingId(null);setForm(emptyForm);}}>Batal edit</button>}</div>
          </form>
          <p className="hint">Total harga dihitung otomatis: berat sebenarnya × harga per kg yang diatur admin. Jika harga belum diatur, data setoran belum dapat disimpan.</p>
        </section>}

        <section className="panel">
          <div className="section-heading list-heading"><div><p className="eyebrow">DATA TRANSAKSI</p><h2>Daftar setoran sampah</h2></div>
            <select className="filter" value={filter} onChange={e => setFilter(e.target.value)}><option value="semua">Semua jenis</option>{wasteTypes.map(type => <option key={type._id} value={type.namaJenis}>{type.namaJenis}</option>)}</select>
          </div>
          <div className="table-wrap"><table><thead><tr><th>Nasabah</th><th>Jenis</th><th>Berat</th><th>Harga/kg</th><th>Total harga</th><th>Tanggal</th><th>Status pengambilan</th><th>Aksi</th></tr></thead>
            <tbody>{items.length === 0 ? <tr><td colSpan="8" className="empty">Belum ada data setoran untuk akun ini.</td></tr> : items.map(item => <tr key={item._id}>
              <td><strong>{item.nasabah?.namaNasabah || "Nasabah"}</strong><small>{item.nasabah?.noTelepon || "—"}</small></td>
              <td><span className={`tag ${item.jenisSampah}`}>{item.jenisSampah}</span></td>
              <td>{Number(item.beratKg).toLocaleString("id-ID")} kg</td>
              <td>Rp {Number(item.hargaPerKg).toLocaleString("id-ID")}</td>
              <td>Rp {(Number(item.beratKg) * Number(item.hargaPerKg)).toLocaleString("id-ID")}</td>
              <td>{new Date(item.tanggalSetor).toLocaleDateString("id-ID")}</td>
              <td><span className={`tag ${item.statusPengambilan === "Sudah Diambil" ? "status-done" : "status-pending"}`}>{item.statusPengambilan || "Belum Diambil"}</span></td>
              <td className="actions">{user?.role === "admin" && <button className="text-button" onClick={() => updatePickupStatus(item)}>{item.statusPengambilan === "Sudah Diambil" ? "Ubah jadi belum diambil" : "Tandai sudah diambil"}</button>}{user && <button className="text-button" onClick={() => startEdit(item)}>Edit</button>}{user?.role === "admin" && <button className="text-button danger" onClick={() => deleteItem(item._id)}>Hapus</button>}</td>
            </tr>)}</tbody>
          </table></div>
          <p className="hint">Nasabah hanya dapat melihat data setoran milik akunnya beserta status pengambilan. Admin dapat melihat seluruh setoran, mengubah status pengambilan, dan menghapus data.</p>
        </section>
        <footer>Bank Sampah · NPM {import.meta.env.VITE_NPM || "2327240088"}</footer>
      </main>
    </div>
  );
}
