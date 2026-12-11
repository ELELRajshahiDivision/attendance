"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

const branches = [
  "রাজশাহী",
  "নাটোর",
  "নওগাঁ",
  "বগুড়া",
  "জয়পুরহাট",
  "পাবনা",
  "সিরাজগঞ্জ",
  "চাঁপাইনবাবগঞ্জ",
];

function getBdDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const day = parts.find((p) => p.type === "day")?.value ?? "";

  return `${year}-${month}-${day}`;
}

type CapturedLocation = {
  lat: number | null;
  lng: number | null;
  locationText: string;
};

async function getCurrentLocation(): Promise<CapturedLocation> {
  if (typeof window === "undefined" || !("geolocation" in navigator)) {
    return { lat: null, lng: null, locationText: "Location unavailable" };
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        let locationText = `${lat}, ${lng}`;

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
            { headers: { "Accept-Language": "en" } }
          );
          if (res.ok) {
            const data = await res.json();
            if (data?.display_name) {
              locationText = data.display_name;
            }
          }
        } catch {
          // Fallback to lat, lng coordinates if reverse geocoding fails
        }

        resolve({ lat, lng, locationText });
      },
      () => {
        resolve({ lat: null, lng: null, locationText: "Location permission denied" });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  });
}

async function uploadSelfie(
  file: File,
  staffId: string,
  dateStr: string,
  type: "in" | "out"
): Promise<{ path: string | null; error: string | null }> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const filePath = `${dateStr}/${staffId}/${type}-${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from("attendance-selfies")
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || "image/jpeg",
    });

  if (error) {
    return { path: null, error: error.message };
  }

  return { path: filePath, error: null };
}

export default function Home() {
  const router = useRouter();

  const [time, setTime] = useState("--:--:-- --");
  const [date, setDate] = useState("");
  const [staffId, setStaffId] = useState<string | null>(null);
  const [branch, setBranch] = useState("");
  const [name, setName] = useState("");
  const [designation, setDesignation] = useState("");
  const [phone, setPhone] = useState("");
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [inSelfie, setInSelfie] = useState<File | null>(null);
  const [outSelfie, setOutSelfie] = useState<File | null>(null);
  const [inTimeActive, setInTimeActive] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [submittingIn, setSubmittingIn] = useState(false);
  const [submittingOut, setSubmittingOut] = useState(false);

  // Load logged-in staff profile automatically
  useEffect(() => {
    let active = true;

    async function loadStaffProfile() {
      setLoadingProfile(true);
      setProfileNotice(null);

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

        const { data: staffData, error: staffError } = await supabase
          .from("staff")
          .select("id, branch_id, full_name, designation, phone")
          .eq("auth_user_id", user.id)
          .maybeSingle();

        if (!active) return;

        if (staffError) {
          setProfileNotice(`Staff তথ্য লোড করা যায়নি: ${staffError.message}`);
          return;
        }

        if (!staffData) {
          setProfileNotice(
            "আপনার অ্যাকাউন্টের সাথে কোনো Staff প্রোফাইল যুক্ত নেই। Admin-এর সাথে যোগাযোগ করুন।"
          );
          return;
        }

        setStaffId(staffData.id);
        setName(staffData.full_name ?? "");
        setDesignation(staffData.designation ?? "");
        setPhone(staffData.phone ?? "");

        if (staffData.branch_id) {
          const { data: branchData, error: branchError } = await supabase
            .from("branches")
            .select("name")
            .eq("id", staffData.branch_id)
            .maybeSingle();

          if (!active) return;

          if (branchError) {
            setProfileNotice(`ব্রাঞ্চ লোড করা যায়নি: ${branchError.message}`);
            return;
          }

          if (branchData?.name) {
            const cleanName = branchData.name.trim();
            setBranch(cleanName === "natore" ? "নাটোর" : cleanName);
          }
        }
      } finally {
        if (active) {
          setLoadingProfile(false);
        }
      }
    }

    void loadStaffProfile();

    return () => {
      active = false;
    };
  }, [router]);

  // Logout
  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    const { error } = await supabase.auth.signOut();

    if (error) {
      alert("Logout করা যায়নি। আবার চেষ্টা করুন।");
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
  }

  // Bangladesh Live Time
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();

      const timeParts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Dhaka",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }).format(now);

      setTime(timeParts);

      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Dhaka",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(now);

      const hour = Number(
        parts.find((p) => p.type === "hour")?.value
      );

      const minute = Number(
        parts.find((p) => p.type === "minute")?.value
      );

      setInTimeActive(hour === 8 && minute >= 0 && minute < 60);

      setDate(
        new Intl.DateTimeFormat("bn-BD", {
          timeZone: "Asia/Dhaka",
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }).format(now)
      );
    };

    updateTime();

    const timer = setInterval(updateTime, 1000);

    return () => clearInterval(timer);
  }, []);

  // Common Input Design
  const inputClass =
    "w-full min-w-0 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3.5 text-sm text-slate-800 outline-none";

  // Form Validation
  function validateForm(selfie: File | null) {
    if (!staffId) {
      alert("Staff তথ্য লোড হয়নি। অনুগ্রহ করে Admin-এর সাথে যোগাযোগ করুন।");
      return false;
    }

    if (
      !name.trim() ||
      !designation.trim() ||
      !phone.trim() ||
      !selfie
    ) {
      alert("সকল তথ্য এবং সেলফি প্রদান করুন।");
      return false;
    }

    if (!selfie.type.startsWith("image/")) {
      alert("অনুগ্রহ করে একটি ছবি নির্বাচন করুন।");
      return false;
    }

    return true;
  }

  // IN TIME Submit
  async function handleIn() {
    if (submittingIn || !inSelfie) return;
    if (!validateForm(inSelfie)) return;

    if (!inTimeActive) {
      alert("ইন টাইম দেওয়ার সময় সকাল ৮টা থেকে ৯টা পর্যন্ত।");
      return;
    }

    setSubmittingIn(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        alert("লগইন সেশন পাওয়া যায়নি। আবার লগইন করুন।");
        router.replace("/login");
        return;
      }

      const todayBd = getBdDateString();

      const { data: existing, error: existingError } = await supabase
        .from("attendance")
        .select("id, check_in_at")
        .eq("staff_id", staffId!)
        .eq("attendance_date", todayBd)
        .maybeSingle();

      if (existingError) {
        alert(`Attendance যাচাই করা যায়নি: ${existingError.message}`);
        return;
      }

      if (existing?.check_in_at) {
        alert("আজকের IN TIME ইতিমধ্যে জমা দেওয়া হয়েছে।");
        return;
      }

      const [uploadRes, loc] = await Promise.all([
        uploadSelfie(inSelfie, staffId!, todayBd, "in"),
        getCurrentLocation(),
      ]);

      if (uploadRes.error || !uploadRes.path) {
        alert(`সেলফি আপলোড করা যায়নি: ${uploadRes.error ?? "Unknown error"}`);
        return;
      }

      const nowIso = new Date().toISOString();

      const payload = {
        check_in_at: nowIso,
        check_in_photo_path: uploadRes.path,
        check_in_lat: loc.lat,
        check_in_lng: loc.lng,
        check_in_location: loc.locationText,
      };

      if (existing?.id) {
        const { error: updateError } = await supabase
          .from("attendance")
          .update(payload)
          .eq("id", existing.id);

        if (updateError) {
          alert(`IN TIME সংরক্ষণ করা যায়নি: ${updateError.message}`);
          return;
        }
      } else {
        const { error: insertError } = await supabase
          .from("attendance")
          .insert({
            staff_id: staffId!,
            attendance_date: todayBd,
            ...payload,
          });

        if (insertError) {
          alert(`IN TIME সংরক্ষণ করা যায়নি: ${insertError.message}`);
          return;
        }
      }

      setInSelfie(null);
      alert("ইন টাইম, সেলফি ও লোকেশন সফলভাবে সংরক্ষণ হয়েছে!");
    } finally {
      setSubmittingIn(false);
    }
  }

  // OUT TIME Submit
  async function handleOut() {
    if (submittingOut || !outSelfie) return;
    if (!validateForm(outSelfie)) return;

    setSubmittingOut(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        alert("লগইন সেশন পাওয়া যায়নি। আবার লগইন করুন।");
        router.replace("/login");
        return;
      }

      const todayBd = getBdDateString();

      const { data: existing, error: existingError } = await supabase
        .from("attendance")
        .select("id, check_out_at")
        .eq("staff_id", staffId!)
        .eq("attendance_date", todayBd)
        .maybeSingle();

      if (existingError) {
        alert(`Attendance যাচাই করা যায়নি: ${existingError.message}`);
        return;
      }

      if (existing?.check_out_at) {
        alert("আজকের OUT TIME ইতিমধ্যে জমা দেওয়া হয়েছে।");
        return;
      }

      const [uploadRes, loc] = await Promise.all([
        uploadSelfie(outSelfie, staffId!, todayBd, "out"),
        getCurrentLocation(),
      ]);

      if (uploadRes.error || !uploadRes.path) {
        alert(`সেলফি আপলোড করা যায়নি: ${uploadRes.error ?? "Unknown error"}`);
        return;
      }

      const nowIso = new Date().toISOString();

      const payload = {
        check_out_at: nowIso,
        check_out_photo_path: uploadRes.path,
        check_out_lat: loc.lat,
        check_out_lng: loc.lng,
        check_out_location: loc.locationText,
      };

      if (existing?.id) {
        const { error: updateError } = await supabase
          .from("attendance")
          .update(payload)
          .eq("id", existing.id);

        if (updateError) {
          alert(`OUT TIME সংরক্ষণ করা যায়নি: ${updateError.message}`);
          return;
        }
      } else {
        const { error: insertError } = await supabase
          .from("attendance")
          .insert({
            staff_id: staffId!,
            attendance_date: todayBd,
            ...payload,
          });

        if (insertError) {
          alert(`OUT TIME সংরক্ষণ করা যায়নি: ${insertError.message}`);
          return;
        }
      }

      setOutSelfie(null);
      alert("আউট টাইম, সেলফি ও লোকেশন সফলভাবে সংরক্ষণ হয়েছে!");
    } finally {
      setSubmittingOut(false);
    }
  }

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-slate-100 px-3 py-4 sm:px-5 sm:py-7 md:px-8 md:py-10">
      <div className="mx-auto w-full max-w-5xl">

        {/* HEADER */}
        <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-950 via-green-900 to-emerald-700 p-5 text-white shadow-xl sm:rounded-3xl sm:p-7 md:p-10">

          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-white/5 sm:h-80 sm:w-80" />

          <div className="pointer-events-none absolute -bottom-32 right-20 h-64 w-64 rounded-full bg-emerald-300/10" />

          <div className="relative z-10">

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300 sm:text-xs sm:tracking-[0.25em]">
                  E-LEARNING & EARNING LIMITED
                </p>

                <h1 className="mt-3 text-2xl font-extrabold leading-tight sm:text-3xl md:text-4xl">
                  Rajshahi Division
                </h1>

                <p className="mt-2 text-[10px] font-medium tracking-widest text-green-100 sm:text-xs">
                  STAFF ATTENDANCE MANAGEMENT SYSTEM
                </p>
              </div>

              {/* LOGOUT BUTTON */}
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-xl border border-white/30 bg-red-500 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loggingOut ? "Logging out..." : "Logout"}
              </button>
            </div>

            {/* CLOCK & DISTRICT */}
            <div className="mt-7 grid grid-cols-1 gap-4 sm:mt-8 md:grid-cols-2">

              {/* LIVE CLOCK */}
              <div className="min-w-0 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md sm:p-6">

                <p className="text-xs font-medium text-green-100 sm:text-sm">
                  CURRENT BANGLADESH TIME
                </p>

                <p className="mt-3 whitespace-nowrap font-mono text-3xl font-extrabold tracking-tight sm:text-5xl">
                  {time}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      inTimeActive ? "bg-green-300" : "bg-amber-300"
                    }`}
                  />

                  <span className="text-xs text-green-100 sm:text-sm">
                    {inTimeActive
                      ? "IN TIME IS OPEN"
                      : "IN TIME IS CLOSED"}
                  </span>
                </div>

              </div>

              {/* DISTRICT INFORMATION */}
              <div className="flex min-w-0 flex-col justify-center rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md sm:p-6">

                <p className="text-xs text-green-100 sm:text-sm">
                  OUR OPERATIONAL AREA
                </p>

                <p className="mt-2 text-3xl font-extrabold sm:text-4xl">
                  08 Districts
                </p>

                <p className="mt-3 text-xs text-green-100 sm:text-sm">
                  {date}
                </p>

              </div>
            </div>
          </div>
        </header>

        {/* ATTENDANCE FORM */}
        <section className="mt-5 overflow-hidden rounded-2xl bg-white shadow-lg sm:mt-7 sm:rounded-3xl">

          {/* FORM HEADING */}
          <div className="border-b border-slate-100 px-5 py-5 sm:px-7 sm:py-7 md:px-9">

            <p className="text-[10px] font-bold uppercase tracking-widest text-green-700 sm:text-xs">
              DAILY ATTENDANCE
            </p>

            <h2 className="mt-2 text-xl font-extrabold text-slate-800 sm:text-2xl">
              কর্মীর উপস্থিতি
            </h2>

            <p className="mt-2 text-xs leading-6 text-slate-500 sm:text-sm">
              আপনার প্রোফাইল তথ্য স্বয়ংক্রিয়ভাবে যুক্ত হয়েছে। শুধু সেলফি প্রদান করে হাজিরা সম্পন্ন করুন।
            </p>

          </div>

          <div className="space-y-7 p-5 sm:p-7 md:p-9">

            {profileNotice && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800 sm:text-sm">
                {profileNotice}
              </div>
            )}

            {/* EMPLOYEE INFORMATION */}
            <div>

              <h3 className="mb-5 text-base font-bold text-slate-800 sm:text-lg">
                Employee Information
              </h3>

              <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">

                {/* BRANCH */}
                <div className="min-w-0">

                  <label className="mb-2 block text-xs font-semibold text-slate-700 sm:text-sm">
                    ব্রাঞ্চ *
                  </label>

                  <select
                    value={branch}
                    disabled
                    className={inputClass}
                  >
                    <option value="">
                      {loadingProfile ? "লোড হচ্ছে..." : "ব্রাঞ্চ যুক্ত নেই"}
                    </option>

                    {branch && !branches.includes(branch) && (
                      <option value={branch}>{branch}</option>
                    )}

                    {branches.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>

                </div>

                {/* NAME */}
                <div className="min-w-0">

                  <label className="mb-2 block text-xs font-semibold text-slate-700 sm:text-sm">
                    কর্মীর সম্পূর্ণ নাম *
                  </label>

                  <input
                    value={loadingProfile ? "লোড হচ্ছে..." : name}
                    readOnly
                    placeholder="কর্মীর সম্পূর্ণ নাম"
                    className={inputClass}
                  />

                </div>

                {/* DESIGNATION */}
                <div className="min-w-0">

                  <label className="mb-2 block text-xs font-semibold text-slate-700 sm:text-sm">
                    পদবী *
                  </label>

                  <input
                    value={loadingProfile ? "লোড হচ্ছে..." : designation}
                    readOnly
                    placeholder="পদবী"
                    className={inputClass}
                  />

                </div>

                {/* PHONE */}
                <div className="min-w-0">

                  <label className="mb-2 block text-xs font-semibold text-slate-700 sm:text-sm">
                    মোবাইল নম্বর *
                  </label>

                  <input
                    type="tel"
                    value={loadingProfile ? "লোড হচ্ছে..." : phone}
                    readOnly
                    placeholder="01XXXXXXXXX"
                    className={inputClass}
                  />

                </div>

              </div>
            </div>

            <div className="border-t border-slate-100" />

            {/* ATTENDANCE SUBMISSION */}
            <div>

              <h3 className="mb-5 text-base font-bold text-slate-800 sm:text-lg">
                Attendance Submission
              </h3>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

                {/* IN TIME CARD */}
                <div className="min-w-0 rounded-2xl border border-green-200 bg-green-50/70 p-4 sm:p-6">

                  <div className="flex flex-wrap items-center justify-between gap-2">

                    <h4 className="text-lg font-extrabold text-green-900">
                      IN TIME
                    </h4>

                    <span className="rounded-full bg-green-100 px-3 py-1.5 text-[10px] font-bold text-green-800 sm:text-xs">
                      08:00 - 09:00 AM
                    </span>

                  </div>

                  <p className="mt-3 text-xs leading-6 text-slate-600 sm:text-sm">
                    অফিসে প্রবেশের সময় নিজের একটি পরিষ্কার সেলফি প্রদান করুন।
                  </p>

                  <label className="mt-5 flex min-w-0 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-green-300 bg-white p-5 text-center transition hover:border-green-600 hover:bg-green-50 sm:p-6">

                    <span className="text-3xl text-green-700">
                      ↑
                    </span>

                    <span className="mt-2 text-sm font-bold text-green-900">
                      {inSelfie
                        ? "ছবি নির্বাচিত হয়েছে"
                        : "Upload Your Selfie"}
                    </span>

                    <span className="mt-1 max-w-full break-all text-[10px] text-slate-500 sm:text-xs">
                      {inSelfie
                        ? inSelfie.name
                        : "Click here to take or select photo"}
                    </span>

                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={(e) =>
                        setInSelfie(e.target.files?.[0] || null)
                      }
                      className="hidden"
                    />

                  </label>

                  <button
                    onClick={handleIn}
                    disabled={!inTimeActive || submittingIn || loadingProfile || !staffId}
                    className="mt-5 min-h-12 w-full rounded-xl bg-green-700 px-4 py-3 text-sm font-bold text-white shadow-md transition hover:bg-green-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-400"
                  >
                    {submittingIn ? "SUBMITTING..." : "SUBMIT IN TIME"}
                  </button>

                </div>

                {/* OUT TIME CARD */}
                <div className="min-w-0 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 sm:p-6">

                  <div className="flex flex-wrap items-center justify-between gap-2">

                    <h4 className="text-lg font-extrabold text-blue-900">
                      OUT TIME
                    </h4>

                    <span className="rounded-full bg-blue-100 px-3 py-1.5 text-[10px] font-bold text-blue-800 sm:text-xs">
                      ANYTIME
                    </span>

                  </div>

                  <p className="mt-3 text-xs leading-6 text-slate-600 sm:text-sm">
                    অফিস ত্যাগ করার সময় নিজের একটি পরিষ্কার সেলফি প্রদান করুন।
                  </p>

                  <label className="mt-5 flex min-w-0 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-300 bg-white p-5 text-center transition hover:border-blue-600 hover:bg-blue-50 sm:p-6">

                    <span className="text-3xl text-blue-700">
                      ↑
                    </span>

                    <span className="mt-2 text-sm font-bold text-blue-900">
                      {outSelfie
                        ? "ছবি নির্বাচিত হয়েছে"
                        : "Upload Your Selfie"}
                    </span>

                    <span className="mt-1 max-w-full break-all text-[10px] text-slate-500 sm:text-xs">
                      {outSelfie
                        ? outSelfie.name
                        : "Click here to take or select photo"}
                    </span>

                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={(e) =>
                        setOutSelfie(e.target.files?.[0] || null)
                      }
                      className="hidden"
                    />

                  </label>

                  <button
                    onClick={handleOut}
                    disabled={submittingOut || loadingProfile || !staffId}
                    className="mt-5 min-h-12 w-full rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white shadow-md transition hover:bg-blue-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-400"
                  >
                    {submittingOut ? "SUBMITTING..." : "SUBMIT OUT TIME"}
                  </button>

                </div>

              </div>
            </div>

          </div>
        </section>

        {/* FOOTER */}
        <footer className="mt-5 rounded-2xl border border-slate-200 bg-white px-4 py-6 text-center shadow-sm sm:mt-7 sm:px-5">

          <p className="text-xs font-extrabold tracking-wide text-slate-800 sm:text-sm">
            E-LEARNING & EARNING LIMITED
          </p>

          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Rajshahi Division
          </p>

          <div className="mx-auto my-4 h-px max-w-xs bg-slate-200" />

          <p className="text-[10px] text-slate-400 sm:text-xs">
            © 2026 All Rights Reserved.
          </p>

        </footer>

      </div>
    </main>
  );
}