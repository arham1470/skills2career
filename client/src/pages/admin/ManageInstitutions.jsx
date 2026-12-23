import PageLoader from "../../components/ui/PageLoader";
import React, { useState, useEffect } from "react";
import { Plus, Building2, MapPin, Pencil, Trash2, X, Search, ExternalLink, FileText } from "lucide-react";
import api from "../../utils/api";
import Button from "../../components/ui/Button";

const institutionTypes = ["university", "college", "institute", "polytechnic"];

const ManageInstitutions = () => {
  const [institutions, setInstitutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    name: "",
    location: "",
    type: "university",
    website: "",
    image: "",
    ugcRecognized: "",
    tvecRegistered: "",
    recognitionSource: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchInstitutions = async () => {
    try {
      const res = await api.get("/institutions");
      setInstitutions(res.data.institutions || []);
    } catch (error) {
      console.error("Failed to fetch institutions:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInstitutions();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: "",
      location: "",
      type: "university",
      website: "",
      image: "",
      ugcRecognized: "",
      tvecRegistered: "",
      recognitionSource: "",
    });
    setShowModal(true);
  };

  const openEdit = (inst) => {
    setEditing(inst);
    setForm({
      name: inst.name,
      location: inst.location,
      type: inst.type,
      website: inst.website || "",
      image: inst.image || "",
      ugcRecognized:
        inst.ugcRecognized === true
          ? "true"
          : inst.ugcRecognized === false
          ? "false"
          : "",
      tvecRegistered:
        inst.tvecRegistered === true
          ? "true"
          : inst.tvecRegistered === false
          ? "false"
          : "",
      recognitionSource: inst.recognitionSource || "",
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        ugcRecognized:
          form.ugcRecognized === "" ? null : form.ugcRecognized === "true",
        tvecRegistered:
          form.tvecRegistered === "" ? null : form.tvecRegistered === "true",
        recognitionSource: form.recognitionSource.trim(),
      };

      if (editing) {
        await api.put(`/institutions/${editing._id}`, payload);
      } else {
        await api.post("/institutions", payload);
      }
      setShowModal(false);
      fetchInstitutions();
    } catch (error) {
      console.error("Failed to save institution:", error);
      alert(error.response?.data?.message || "Failed to save institution");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to deactivate this institution?")) return;
    try {
      await api.delete(`/institutions/${id}`);
      fetchInstitutions();
    } catch (error) {
      console.error("Failed to delete institution:", error);
    }
  };

  const filtered = institutions.filter((i) =>
    i.name.toLowerCase().includes(search.toLowerCase()) ||
    i.location.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <PageLoader />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Manage Institutions</h1>
          <p className="text-gray-500 mt-1">Add and manage educational institutions.</p>
        </div>
        <Button variant="primary" onClick={openAdd} className="flex items-center gap-2">
          <Plus className="w-4 h-4" /> Add Institution
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search institutions..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Name</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Location</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Type</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Status</th>
                <th className="text-right px-4 py-3 font-semibold text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((inst) => (
                <tr key={inst._id} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {inst.image ? (
                        <img src={inst.image} alt={inst.name} className="w-8 h-8 rounded-lg object-cover border border-gray-200 shrink-0" />
                      ) : (
                        <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                      )}
                      <span className="font-medium text-gray-900">{inst.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-gray-400" />
                      {inst.location}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 capitalize">
                      {inst.type}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${inst.isActive ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>
                      {inst.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => openEdit(inst)} className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(inst._id)} className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="text-center py-12 text-gray-500">No institutions found.</div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg md:max-w-3xl max-h-[92vh] flex flex-col overflow-hidden animate-fade-up">
            <div className="shrink-0 flex items-center justify-between px-5 sm:px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-semibold text-gray-900">{editing ? "Edit Institution" : "Add Institution"}</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                    placeholder="e.g. University of Colombo"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                  <input
                    required
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                    placeholder="e.g. Colombo, Sri Lanka"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                  >
                    {institutionTypes.map((t) => (
                      <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Website (optional)</label>
                  <input
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                    placeholder="https://example.com"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Image URL (optional)</label>
                  <div className="flex items-center gap-3">
                    <input
                      value={form.image}
                      onChange={(e) => setForm({ ...form, image: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                      placeholder="https://example.com/logo.png"
                    />
                    {form.image && (
                      <img src={form.image} alt="Preview" className="w-11 h-11 shrink-0 rounded-lg object-cover border border-gray-200" onError={(e) => e.target.style.display = 'none'} />
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">UGC Recognition</label>
                  <select
                    value={form.ugcRecognized}
                    onChange={(e) => setForm({ ...form, ugcRecognized: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                  >
                    <option value="">Unverified</option>
                    <option value="true">Recognized</option>
                    <option value="false">Not recognized</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">TVEC Registration</label>
                  <select
                    value={form.tvecRegistered}
                    onChange={(e) => setForm({ ...form, tvecRegistered: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                  >
                    <option value="">Unverified</option>
                    <option value="true">Registered</option>
                    <option value="false">Not registered</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Recognition Source / Supporting Data</label>
                  <input
                    value={form.recognitionSource}
                    onChange={(e) => setForm({ ...form, recognitionSource: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-200 outline-none transition-all"
                    placeholder="e.g. UGC approved list URL or TVEC registration number"
                  />
                  <p className="text-xs text-gray-500 mt-1">Only claim recognition when this source is available.</p>
                </div>
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-4 border-t border-gray-100">
                <Button type="button" variant="secondary" onClick={() => setShowModal(false)} className="w-full sm:w-auto">
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={submitting} className="w-full sm:w-auto sm:min-w-[140px]">
                  {submitting ? <FileText className="w-4 h-4 animate-pulse mx-auto" /> : (editing ? "Save Changes" : "Add Institution")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageInstitutions;
