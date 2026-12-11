"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

type AttendanceRow = {
  id: string;
  staff_id: string;
  attendance_date: string;
  check_in_at: string | null;
  check_in_photo_path: string | null;
  check_in_lat: number | null;
  check_in_lng: number | null;
  check_in_location: string | null;
  check_out_at: string | null;
  check_out_photo_path: string | null;
  check_out_lat: number | null;
  check_out_lng: number | null;
  check_out_location: string | null;
  created_at: string;
};

type StaffRow = {
  id: string;
  branch_id: string | null;
  full_name: string;
  designation: string | null;
  phone: string | null;
  email?: string | null;
  auth_user_id?: string | null;
  is_active?: boolean | null;
};

type BranchRow = {
  id: string;
  name: string;
};

type TabKey = "attendance" | "staff" | "reports";

function formatDateBd(dateStr: string) {
  const parsed = new Date(`${dateStr}T00:00:00+06:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTimeBd(isoStr: string | null) {
  if (!isoStr) return "—";
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleTimeString("en-US", {
    timeZone: "Asia/Dhaka",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function getSelfiePublicUrl(path: string | null) {
  if (!path) return null;
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!baseUrl) return null;
  return `${baseUrl}/storage/v1/object/public/attendance-selfies/${path}`;
}

function getGoogleMapsUrl(lat: number | null, lng: number | null) {
  if (lat === null || lng === null) return null;
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

export default function AdminPage() {
  const router = useRouter();

  const [checkingAccess, setCheckingAccess] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>("attendance");
  const [attendanceList, setAttendanceList] = useState<AttendanceRow[]>([]);
  const [staffList, setStaffList] = useState<StaffRow[]>([]);
  const [branches, setBranches] = useState<BranchRow[]>([]);
  const [queryError, setQueryError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [designation, setDesignation] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");
  const [savingStaff, setSavingStaff] = useState(false);
  const [staffMessage, setStaffMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [reportBranchId, setReportBranchId] = useState<string>("ALL");
  const [reportStaffId, setReportStaffId] = useState<string>("ALL");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");

  useEffect(() => {
    let active = true;

    async function loadAdminData() {
      setCheckingAccess(true);
      setQueryError(null);

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (userError || !user) {
          router.replace("/login");
          return;
        }

        const [attendanceRes, staffRes, branchesRes] = await Promise.all([
          supabase
            .from("attendance")
            .select(
              "id, staff_id, attendance_date, check_in_at, check_in_photo_path, check_in_lat, check_in_lng, check_in_location, check_out_at, check_out_photo_path, check_out_lat, check_out_lng, check_out_location, created_at"
            )
            .order("attendance_date", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(200),
          supabase
            .from("staff")
            .select(
              "id, branch_id, full_name, designation, phone, email, auth_user_id, is_active"
            )
            .order("full_name", { ascending: true }),
          supabase
            .from("branches")
            .select("id, name")
            .order("name", { ascending: true }),
        ]);

        if (!active) return;

        const firstErr =
          attendanceRes.error?.message ||
          staffRes.error?.message ||
          branchesRes.error?.message ||
          null;

        if (firstErr) {
          setQueryError(firstErr);
        }

        const loadedBranches = (branchesRes.data ?? []) as BranchRow[];
        setBranches(loadedBranches);
        if (loadedBranches.length > 0) {
          setSelectedBranchId((prev) => prev || loadedBranches[0].id);
        }

        setStaffList((staffRes.data ?? []) as StaffRow[]);
        setAttendanceList((attendanceRes.data ?? []) as AttendanceRow[]);
      } finally {
        if (active) {
          setCheckingAccess(false);
        }
      }
    }

    void loadAdminData();

    return () => {
      active = false;
    };
  }, [router]);

  const branchMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of branches) {
      map.set(b.id, b.name);
    }
    return map;
  }, [branches]);

  const staffMap = useMemo(() => {
    const map = new Map<string, StaffRow>();
    for (const s of staffList) {
      map.set(s.id, s);
    }
    return map;
  }, [staffList]);

  const enrichedRecords = useMemo(() => {
    return attendanceList.map((row) => {
      const staff = staffMap.get(row.staff_id);
      const branchId = staff?.branch_id ?? "";
      const branchName = branchId ? branchMap.get(branchId) ?? "—" : "—";

      let statusLabel = "No Check-In";
      if (row.check_in_at && row.check_out_at) {
        statusLabel = "Completed";
      } else if (row.check_in_at) {
        statusLabel = "Checked In";
      } else if (row.check_out_at) {
        statusLabel = "Checked Out";
      }

      return {
        ...row,
        staffName: staff?.full_name ?? "Unknown Staff",
        designation: staff?.designation ?? "",
        phone: staff?.phone ?? "",
        branchId,
        branchName,
        statusLabel,
        inPhotoUrl: getSelfiePublicUrl(row.check_in_photo_path),
        outPhotoUrl: getSelfiePublicUrl(row.check_out_photo_path),
        inMapUrl: getGoogleMapsUrl(row.check_in_lat, row.check_in_lng),
        outMapUrl: getGoogleMapsUrl(row.check_out_lat, row.check_out_lng),
      };
    });
  }, [attendanceList, staffMap, branchMap]);

  const filteredStaffOptions = useMemo(() => {
    if (reportBranchId === "ALL") return staffList;
    return staffList.filter((s) => s.branch_id === reportBranchId);
  }, [staffList, reportBranchId]);

  const reportRows = useMemo(() => {
    return enrichedRecords.filter((item) => {
      if (reportBranchId !== "ALL" && item.branchId !== reportBranchId) {
        return false;
      }
      if (reportStaffId !== "ALL" && item.staff_id !== reportStaffId) {
        return false;
      }
      if (fromDate && item.attendance_date < fromDate) {
        return false;
      }
      if (toDate && item.attendance_date > toDate) {
        return false;
      }
      return true;
    });
  }, [enrichedRecords, reportBranchId, reportStaffId, fromDate, toDate]);

  async function handleAddStaff(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingStaff) return;

    setStaffMessage(null);

    if (
      !fullName.trim() ||
      !designation.trim() ||
      !phone.trim() ||
      !selectedBranchId
    ) {
      setStaffMessage({
        type: "error",
        text: "নাম, পদবী, মোবাইল নম্বর এবং ব্রাঞ্চ অবশ্যই পূরণ করুন।",
      });
      return;
    }

    setSavingStaff(true);

    try {
      const cleanEmail = email.trim().toLowerCase() || null;

      let linkedAuthId: string | null = null;
      if (cleanEmail) {
        const { data: authLookup } = await supabase
          .from("staff")
          .select("auth_user_id")
          .eq("email", cleanEmail)
          .not("auth_user_id", "is", null)
          .maybeSingle();
        linkedAuthId = authLookup?.auth_user_id ?? null;
      }

      const { data: inserted, error } = await supabase
        .from("staff")
        .insert({
          full_name: fullName.trim(),
          designation: designation.trim(),
          phone: phone.trim(),
          email: cleanEmail,
          branch_id: selectedBranchId,
          auth_user_id: linkedAuthId,
          is_active: true,
        })
        .select(
          "id, branch_id, full_name, designation, phone, email, auth_user_id, is_active"
        )
        .single();

      if (error || !inserted) {
        setStaffMessage({
          type: "error",
          text: `Staff যুক্ত করা যায়নি: ${error?.message ?? "Unknown error"}`,
        });
        return;
      }

      setStaffList((prev) =>
        [...prev, inserted as StaffRow].sort((a, b) =>
          a.full_name.localeCompare(b.full_name)
        )
      );
      setFullName("");
      setDesignation("");
      setPhone("");
      setEmail("");
      setStaffMessage({
        type: "success",
        text: "নতুন Staff সফলভাবে যুক্ত হয়েছে! তিনি ইমেইল দিয়ে লগইন করলে প্রোফাইল অটো-লিংক হয়ে যাবে।",
      });
    } finally {
      setSavingStaff(false);
    }
  }

  function handleExportCsv() {
    const headers = [
      "Date",
      "Staff Name",
      "Designation",
      "Phone",
      "Branch",
      "Check In Time",
      "Check In Location",
      "Check In Map Link",
      "Check Out Time",
      "Check Out Location",
      "Check Out Map Link",
      "Status",
    ];

    const escapeCsv = (val: string | number | null | undefined) => {
      const str = String(val ?? "");
      return `"${str.replace(/"/g, '""')}"`;
    };

    const lines = [
      headers.map(escapeCsv).join(","),
      ...reportRows.map((r) =>
        [
          r.attendance_date,
          r.staffName,
          r.designation,
          r.phone,
          r.branchName,
          formatTimeBd(r.check_in_at),
          r.check_in_location ?? "",
          r.inMapUrl ?? "",
          formatTimeBd(r.check_out_at),
          r.check_out_location ?? "",
          r.outMapUrl ?? "",
          r.statusLabel,
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];

    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `attendance-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (checkingAccess) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="bg-white p-8 rounded-xl shadow text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-green-600 border-t-transparent mx-auto mb-4" />
          <p className="text-slate-600 font-semibold">
            Loading Admin Dashboard...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 sm:p-6">
      <div className="max-w-7xl mx-auto">
        <header className="bg-white rounded-xl shadow-sm p-6 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              E-learning Rajshahi Division
            </h1>
            <p className="text-slate-500 mt-1">Admin Dashboard</p>
          </div>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Staff Attendance Page ↗
          </a>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
          <button
            type="button"
            onClick={() => setActiveTab("staff")}
            className={`text-left rounded-xl p-6 shadow-sm transition border-2 cursor-pointer ${
              activeTab === "staff"
                ? "bg-green-50/70 border-green-600"
                : "bg-white border-transparent hover:border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-lg text-slate-900">
                Staff Management
              </h2>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                {staffList.length} Staff
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-2">
              Manage all branch staff members &amp; add new staff.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("attendance")}
            className={`text-left rounded-xl p-6 shadow-sm transition border-2 cursor-pointer ${
              activeTab === "attendance"
                ? "bg-green-50/70 border-green-600"
                : "bg-white border-transparent hover:border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-lg text-slate-900">
                Attendance
              </h2>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-green-100 text-green-800">
                {enrichedRecords.length} Logs
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-2">
              Manage staff IN and OUT attendance with selfie &amp; GPS.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("reports")}
            className={`text-left rounded-xl p-6 shadow-sm transition border-2 cursor-pointer ${
              activeTab === "reports"
                ? "bg-green-50/70 border-green-600"
                : "bg-white border-transparent hover:border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-lg text-slate-900">
                Reports
              </h2>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-100 text-blue-800">
                Branch &amp; Staff
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-2">
              Generate branch-wise &amp; individual staff attendance reports.
            </p>
          </button>
        </section>

        {queryError && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load data: {queryError}
          </div>
        )}

        {activeTab === "staff" && (
          <section className="bg-white rounded-xl shadow-sm p-6 space-y-8">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Add New Staff Member
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                নতুন কর্মীর তথ্য যুক্ত করুন। কর্মী তার ইমেইল দিয়ে লগইন করলে প্রোফাইল অটোমেটিক যুক্ত হয়ে যাবে।
              </p>

              {staffMessage && (
                <div
                  className={`mt-4 rounded-lg border p-3.5 text-sm ${
                    staffMessage.type === "success"
                      ? "border-green-200 bg-green-50 text-green-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {staffMessage.text}
                </div>
              )}

              <form
                onSubmit={handleAddStaff}
                className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Branch *
                  </label>
                  <select
                    value={selectedBranchId}
                    onChange={(e) => setSelectedBranchId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Joy"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Designation *
                  </label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g. Trainer"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Phone *
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Login Email (Auto-Link)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="staff@example.com"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingStaff}
                    className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                  >
                    {savingStaff ? "Saving..." : "+ Add Staff"}
                  </button>
                </div>
              </form>
            </div>

            <div className="border-t border-slate-100 pt-6">
              <h3 className="text-lg font-bold text-slate-900 mb-4">
                All Branch Staff ({staffList.length})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                      <th className="py-3 px-4 font-semibold">Name</th>
                      <th className="py-3 px-4 font-semibold">Designation</th>
                      <th className="py-3 px-4 font-semibold">Phone</th>
                      <th className="py-3 px-4 font-semibold">Branch</th>
                      <th className="py-3 px-4 font-semibold">Email</th>
                      <th className="py-3 px-4 font-semibold">Account Link</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {staffList.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {s.full_name}
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {s.designation || "—"}
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {s.phone || "—"}
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {s.branch_id ? branchMap.get(s.branch_id) ?? "—" : "—"}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {s.email || "—"}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${
                              s.auth_user_id
                                ? "bg-green-100 text-green-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {s.auth_user_id ? "Linked" : "Pending Login"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeTab === "attendance" && (
          <section className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Attendance History
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Recent staff attendance records with selfie photo &amp; live GPS location
                </p>
              </div>
              <span className="text-xs font-medium bg-slate-100 text-slate-700 px-3 py-1.5 rounded-full self-start sm:self-auto">
                Total Shown: {enrichedRecords.length}
              </span>
            </div>

            {enrichedRecords.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                No attendance records found yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold">Staff Name</th>
                      <th className="py-3 px-4 font-semibold">Branch</th>
                      <th className="py-3 px-4 font-semibold">Check In</th>
                      <th className="py-3 px-4 font-semibold">Check Out</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enrichedRecords.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50 align-top">
                        <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-800">
                          {formatDateBd(item.attendance_date)}
                        </td>

                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">
                            {item.staffName}
                          </div>
                          {item.designation && (
                            <div className="text-xs text-slate-500">
                              {item.designation}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                          {item.branchName}
                        </td>

                        <td className="py-3 px-4 min-w-[210px]">
                          <div className="font-medium text-slate-800">
                            {formatTimeBd(item.check_in_at)}
                          </div>
                          {item.inPhotoUrl && (
                            <a
                              href={item.inPhotoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-block"
                              title="Click to view full selfie"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.inPhotoUrl}
                                alt={`${item.staffName} Check-In Selfie`}
                                className="h-14 w-14 rounded-lg object-cover border border-slate-200 hover:opacity-85"
                              />
                            </a>
                          )}
                          {item.check_in_location && (
                            <div className="mt-1.5 text-xs text-slate-600 max-w-[230px]">
                              <p className="line-clamp-2">{item.check_in_location}</p>
                              {item.inMapUrl && (
                                <a
                                  href={item.inMapUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-green-700 font-semibold hover:underline mt-0.5 inline-block"
                                >
                                  View on Map ↗
                                </a>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 min-w-[210px]">
                          <div className="font-medium text-slate-800">
                            {formatTimeBd(item.check_out_at)}
                          </div>
                          {item.outPhotoUrl && (
                            <a
                              href={item.outPhotoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1.5 inline-block"
                              title="Click to view full selfie"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.outPhotoUrl}
                                alt={`${item.staffName} Check-Out Selfie`}
                                className="h-14 w-14 rounded-lg object-cover border border-slate-200 hover:opacity-85"
                              />
                            </a>
                          )}
                          {item.check_out_location && (
                            <div className="mt-1.5 text-xs text-slate-600 max-w-[230px]">
                              <p className="line-clamp-2">{item.check_out_location}</p>
                              {item.outMapUrl && (
                                <a
                                  href={item.outMapUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-700 font-semibold hover:underline mt-0.5 inline-block"
                                >
                                  View on Map ↗
                                </a>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${
                              item.statusLabel === "Completed"
                                ? "bg-green-100 text-green-700"
                                : item.statusLabel === "Checked In" ||
                                  item.statusLabel === "Checked Out"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {item.statusLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {activeTab === "reports" && (
          <section className="bg-white rounded-xl shadow-sm p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Branch &amp; Individual Staff Attendance Report
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  ব্রাঞ্চ এবং একজন নির্দিষ্ট কর্মী (ও তারিখ) নির্বাচন করে বিস্তারিত রিপোর্ট দেখুন ও CSV ডাউনলোড করুন।
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={reportRows.length === 0}
                className="self-start sm:self-auto rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                Download CSV ({reportRows.length})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Branch
                </label>
                <select
                  value={reportBranchId}
                  onChange={(e) => {
                    setReportBranchId(e.target.value);
                    setReportStaffId("ALL");
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option value="ALL">All Branches</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Staff (নির্দিষ্ট কর্মী)
                </label>
                <select
                  value={reportStaffId}
                  onChange={(e) => setReportStaffId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  <option value="ALL">All Staff in Branch</option>
                  {filteredStaffOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} {s.designation ? `(${s.designation})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  From Date
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  To Date
                </label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                />
              </div>
            </div>

            {reportRows.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                নির্বাচিত ফিল্টারে কোনো অ্যাটেনডেন্স রেকর্ড পাওয়া যায়নি।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold">Staff</th>
                      <th className="py-3 px-4 font-semibold">Branch</th>
                      <th className="py-3 px-4 font-semibold">Check In</th>
                      <th className="py-3 px-4 font-semibold">Check Out</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportRows.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50 align-top">
                        <td className="py-3 px-4 whitespace-nowrap font-medium text-slate-800">
                          {formatDateBd(item.attendance_date)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">
                            {item.staffName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.designation} {item.phone ? `• ${item.phone}` : ""}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                          {item.branchName}
                        </td>
                        <td className="py-3 px-4 min-w-[200px]">
                          <div className="font-medium text-slate-800">
                            {formatTimeBd(item.check_in_at)}
                          </div>
                          {item.inPhotoUrl && (
                            <a
                              href={item.inPhotoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-block"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.inPhotoUrl}
                                alt={`${item.staffName} Check-In`}
                                className="h-12 w-12 rounded object-cover border border-slate-200"
                              />
                            </a>
                          )}
                          {item.check_in_location && (
                            <div className="mt-1 text-xs text-slate-600">
                              <p className="line-clamp-2">{item.check_in_location}</p>
                              {item.inMapUrl && (
                                <a
                                  href={item.inMapUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-green-700 font-semibold hover:underline"
                                >
                                  View on Map ↗
                                </a>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 min-w-[200px]">
                          <div className="font-medium text-slate-800">
                            {formatTimeBd(item.check_out_at)}
                          </div>
                          {item.outPhotoUrl && (
                            <a
                              href={item.outPhotoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-block"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.outPhotoUrl}
                                alt={`${item.staffName} Check-Out`}
                                className="h-12 w-12 rounded object-cover border border-slate-200"
                              />
                            </a>
                          )}
                          {item.check_out_location && (
                            <div className="mt-1 text-xs text-slate-600">
                              <p className="line-clamp-2">{item.check_out_location}</p>
                              {item.outMapUrl && (
                                <a
                                  href={item.outMapUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-700 font-semibold hover:underline"
                                >
                                  View on Map ↗
                                </a>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${
                              item.statusLabel === "Completed"
                                ? "bg-green-100 text-green-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {item.statusLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}