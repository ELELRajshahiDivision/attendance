
export default function StaffManagementPage() {
  return (
    <main className="min-h-screen bg-slate-100 p-6">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header */}
        <header className="bg-white rounded-xl shadow-sm p-6">
          <h1 className="text-2xl font-bold text-slate-900">
            Staff Management
          </h1>

          <p className="text-slate-500 mt-2">
            Manage staff members of E-Learning Rajshahi Division.
          </p>
        </header>

        {/* Information Cards */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">

          <div className="bg-white rounded-xl shadow-sm p-6 border-l-4 border-green-500">
            <div className="text-green-600 text-3xl mb-3">
              👥
            </div>

            <h2 className="text-lg font-semibold text-slate-800">
              Manual Staff Registration
            </h2>

            <p className="text-slate-500 text-sm mt-2">
              All staff accounts will be created manually
              by the authorized administrator.
            </p>

            <span className="inline-block mt-4 text-sm font-medium text-green-700 bg-green-50 px-3 py-2 rounded-lg">
              Manual Registration
            </span>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border-l-4 border-blue-500">
            <div className="text-blue-600 text-3xl mb-3">
              🔐
            </div>

            <h2 className="text-lg font-semibold text-slate-800">
              Staff Login
            </h2>

            <p className="text-slate-500 text-sm mt-2">
              Registered staff members can log in using
              their assigned Staff ID and Password.
            </p>

            <span className="inline-block mt-4 text-sm font-medium text-blue-700 bg-blue-50 px-3 py-2 rounded-lg">
              Secure Login
            </span>
          </div>

        </section>

        {/* Manual Registration Instructions */}
        <section className="bg-white rounded-xl shadow-sm p-6">

          <h2 className="text-xl font-bold text-slate-900 mb-5">
            Staff Registration Guidelines
          </h2>

          <div className="space-y-5">

            <div className="flex gap-4">
              <div className="w-9 h-9 shrink-0 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold">
                1
              </div>

              <div>
                <h3 className="font-semibold text-slate-800">
                  Create Staff Authentication Account
                </h3>

                <p className="text-sm text-slate-500 mt-1">
                  Authorized administrator will create
                  the staff login account through
                  Supabase Authentication.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-9 h-9 shrink-0 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold">
                2
              </div>

              <div>
                <h3 className="font-semibold text-slate-800">
                  Add Staff Information
                </h3>

                <p className="text-sm text-slate-500 mt-1">
                  Staff ID, Name, Phone, Designation and
                  Branch information will be entered
                  into the staff database.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-9 h-9 shrink-0 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold">
                3
              </div>

              <div>
                <h3 className="font-semibold text-slate-800">
                  Assign Staff Role
                </h3>

                <p className="text-sm text-slate-500 mt-1">
                  The corresponding Authentication User ID
                  will be assigned the staff role in
                  user_roles.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="w-9 h-9 shrink-0 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold">
                4
              </div>

              <div>
                <h3 className="font-semibold text-slate-800">
                  Staff Login
                </h3>

                <p className="text-sm text-slate-500 mt-1">
                  Staff members can now log in and
                  use the attendance management system.
                </p>
              </div>
            </div>

          </div>

        </section>

        {/* Notice */}
        <section className="bg-amber-50 border border-amber-200 rounded-xl p-5">

          <h3 className="font-semibold text-amber-800">
            Important Notice
          </h3>

          <p className="text-sm text-amber-700 mt-2">
            Staff accounts are not created from this
            dashboard. Only authorized administrators
            can manage staff registration manually.
          </p>

        </section>

      </div>
    </main>
  );
}
