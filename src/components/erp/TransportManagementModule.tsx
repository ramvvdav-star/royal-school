import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  Download,
  MapPin,
  Printer,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useSchoolData } from '../../context/SchoolDataContext';
import { exportCsvReport } from '../../services/repository';
import type { TransportDriver, TransportVehicle } from '../../types/school';

export const TransportManagementModule: React.FC = () => {
  const {
    data,
    upsertTransportVehicle,
    upsertTransportDriver,
    upsertTransportRoute,
    upsertTransportStop,
    assignStudentTransport,
  } = useSchoolData();

  const [tab, setTab] = useState<'routes' | 'assignments' | 'vehicles' | 'drivers'>('routes');
  const [banner, setBanner] = useState<string | null>(null);

  // Assign student state
  const [stuId, setStuId] = useState(data.students[0]?.id || '');
  const [routeId, setRouteId] = useState(data.transportRoutes[0]?.id || '');
  const [stopId, setStopId] = useState(data.transportStops[0]?.id || '');

  // Add vehicle state
  const [vNumber, setVNumber] = useState('');
  const [vType, setVType] = useState<TransportVehicle['vehicle_type']>('School Bus');
  const [vCapacity, setVCapacity] = useState(36);
  const [vIns, setVIns] = useState('2027-03-31');
  const [vFit, setVFit] = useState('2027-03-31');

  // Add driver state
  const [dName, setDName] = useState('');
  const [dPhone, setDPhone] = useState('');
  const [dLic, setDLic] = useState('');
  const [dLicExp, setDLicExp] = useState('2028-12-31');

  // Add stop state
  const [sRouteId, setSRouteId] = useState(data.transportRoutes[0]?.id || '');
  const [sName, setSName] = useState('');
  const [sPickup, setSPickup] = useState('07:25');
  const [sDrop, setSDrop] = useState('14:25');
  const [sFee, setSFee] = useState(900);

  const vehicleMap = useMemo(
    () => new Map(data.transportVehicles.map((v) => [v.id, v])),
    [data.transportVehicles]
  );
  const driverMap = useMemo(
    () => new Map(data.transportDrivers.map((d) => [d.id, d])),
    [data.transportDrivers]
  );
  const routeMap = useMemo(
    () => new Map(data.transportRoutes.map((r) => [r.id, r])),
    [data.transportRoutes]
  );
  const stopMap = useMemo(
    () => new Map(data.transportStops.map((s) => [s.id, s])),
    [data.transportStops]
  );
  const studentMap = useMemo(
    () => new Map(data.students.map((s) => [s.id, s])),
    [data.students]
  );

  const routeStops = useMemo(
    () => data.transportStops.filter((s) => s.route_id === routeId),
    [data.transportStops, routeId]
  );

  const handleAssignStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenStop = stopId || routeStops[0]?.id || '';
    if (!stuId || !routeId || !chosenStop) return;
    await assignStudentTransport({
      id: `st-tr-${Date.now()}`,
      student_id: stuId,
      route_id: routeId,
      stop_id: chosenStop,
      active_from: new Date().toISOString().slice(0, 10),
      is_active: true,
    });
    setBanner(`Assigned ${studentMap.get(stuId)?.full_name || 'Student'} to route manifest.`);
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    const v: TransportVehicle = {
      id: `veh-${Date.now()}`,
      vehicle_number: vNumber.trim().toUpperCase(),
      vehicle_type: vType,
      capacity: Number(vCapacity),
      insurance_expiry: vIns,
      fitness_expiry: vFit,
      permit_expiry: vFit,
      gps_device_id: null,
      is_active: true,
    };
    await upsertTransportVehicle(v);
    setVNumber('');
    setBanner(`Added vehicle ${v.vehicle_number}.`);
  };

  const handleAddDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    const d: TransportDriver = {
      id: `drv-${Date.now()}`,
      full_name: dName.trim(),
      phone: dPhone.trim(),
      license_number: dLic.trim().toUpperCase(),
      license_expiry: dLicExp,
      assigned_vehicle_id: data.transportVehicles[0]?.id || null,
      is_active: true,
    };
    await upsertTransportDriver(d);
    setDName('');
    setDPhone('');
    setDLic('');
    setBanner(`Added driver ${d.full_name}.`);
  };

  const handleAddStop = async (e: React.FormEvent) => {
    e.preventDefault();
    const existingCount = data.transportStops.filter((s) => s.route_id === sRouteId).length;
    await upsertTransportStop({
      id: `stop-${Date.now()}`,
      route_id: sRouteId,
      stop_order: existingCount + 1,
      stop_name: sName.trim(),
      pickup_time: sPickup,
      drop_time: sDrop,
      monthly_fee: Number(sFee),
    });
    setSName('');
    setBanner('Added stop to route.');
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
        <strong>Hardware Note on Live Bus GPS:</strong> Fleet, drivers, stops, compliance expiry
        dates, and student route manifests are managed live here. Real-time GPS coordinates require
        external telematics hardware (AIS-140 GPS trackers) integrated via backend telemetry
        webhooks; this system does not fabricate fake live GPS coordinates.
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'routes', label: `Routes & Manifests (${data.transportRoutes.length})`, icon: MapPin },
            { id: 'assignments', label: `Student Assignments (${data.studentTransport.length})`, icon: Bus },
            { id: 'vehicles', label: `Vehicles (${data.transportVehicles.length})`, icon: ShieldCheck },
            { id: 'drivers', label: `Drivers (${data.transportDrivers.length})`, icon: User },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-2 text-xs font-semibold ${
                  active
                    ? 'bg-[#0F294A] text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Manifests
          </button>
          <button
            type="button"
            onClick={() =>
              exportCsvReport(
                'ris-transport-manifest.csv',
                ['Student', 'Admission No', 'Route', 'Stop', 'Pickup', 'Monthly Fee'],
                data.studentTransport
                  .filter((st) => st.is_active)
                  .map((st) => {
                    const stu = studentMap.get(st.student_id);
                    const rt = routeMap.get(st.route_id);
                    const sp = stopMap.get(st.stop_id);
                    return [
                      stu?.full_name || st.student_id,
                      stu?.admission_number || '',
                      rt ? `${rt.route_code} — ${rt.route_name}` : st.route_id,
                      sp?.stop_name || st.stop_id,
                      sp?.pickup_time || '',
                      sp?.monthly_fee || 0,
                    ];
                  })
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F294A]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Manifest CSV
          </button>
        </div>
      </div>

      {tab === 'routes' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {data.transportRoutes.map((rt) => {
              const veh = rt.vehicle_id ? vehicleMap.get(rt.vehicle_id) : undefined;
              const drv = rt.driver_id ? driverMap.get(rt.driver_id) : undefined;
              const stops = data.transportStops.filter((s) => s.route_id === rt.id);
              const riders = data.studentTransport.filter(
                (st) => st.route_id === rt.id && st.is_active
              );
              return (
                <div key={rt.id} className="rounded-lg border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#0F294A]">
                        {rt.route_code}
                      </span>
                      <h3 className="font-serif text-lg font-bold text-slate-900">
                        {rt.route_name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => upsertTransportRoute({ ...rt, is_active: !rt.is_active })}
                      className={`text-xs font-semibold ${
                        rt.is_active ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {rt.is_active ? 'Route Active' : 'Paused'}
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
                    <span>
                      Vehicle: <strong>{veh?.vehicle_number || 'Unassigned'}</strong> (Cap:{' '}
                      {veh?.capacity || 0})
                    </span>
                    <span>
                      Driver: <strong>{drv?.full_name || 'Unassigned'}</strong> ({drv?.phone})
                    </span>
                    <span>
                      Assigned Students: <strong className="font-mono">{riders.length}</strong>
                    </span>
                  </div>

                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Stop Name</th>
                          <th className="px-3 py-2">Pickup / Drop</th>
                          <th className="px-3 py-2 text-right">Monthly Fee</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {stops.map((s) => (
                          <tr key={s.id}>
                            <td className="px-3 py-2 font-mono">{s.stop_order}</td>
                            <td className="px-3 py-2 font-semibold text-[#0F294A]">{s.stop_name}</td>
                            <td className="px-3 py-2 font-mono tabular-nums text-slate-600">
                              {s.pickup_time} / {s.drop_time}
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                              ₹{s.monthly_fee}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleAddStop}
            className="h-fit space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="font-serif text-lg font-bold text-[#0F294A]">Add Route Stop</h3>
            <select
              value={sRouteId}
              onChange={(e) => setSRouteId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {data.transportRoutes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.route_code} — {r.route_name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              placeholder="Stop Name"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={sPickup}
                onChange={(e) => setSPickup(e.target.value)}
                className="rounded-md border border-slate-300 px-2.5 py-2 font-mono text-xs"
              />
              <input
                type="time"
                value={sDrop}
                onChange={(e) => setSDrop(e.target.value)}
                className="rounded-md border border-slate-300 px-2.5 py-2 font-mono text-xs"
              />
            </div>
            <input
              type="number"
              min={0}
              value={sFee}
              onChange={(e) => setSFee(Number(e.target.value))}
              placeholder="Monthly Fee (INR)"
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white"
            >
              Save Stop
            </button>
          </form>
        </div>
      )}

      {tab === 'assignments' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAssignStudent}
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="font-serif text-lg font-bold text-[#0F294A]">Assign Student to Bus</h3>
            <select
              value={stuId}
              onChange={(e) => setStuId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {data.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.admission_number} — {s.full_name}
                </option>
              ))}
            </select>
            <select
              value={routeId}
              onChange={(e) => {
                setRouteId(e.target.value);
                const firstStop = data.transportStops.find((sp) => sp.route_id === e.target.value);
                setStopId(firstStop?.id || '');
              }}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {data.transportRoutes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.route_code} — {r.route_name}
                </option>
              ))}
            </select>
            <select
              value={stopId}
              onChange={(e) => setStopId(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              {routeStops.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.stop_name} (₹{sp.monthly_fee}/mo)
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white"
            >
              Save Route Assignment
            </button>
          </form>

          <div className="rounded-lg border border-slate-200 bg-white lg:col-span-8 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Student</th>
                  <th className="px-4 py-2.5 font-semibold">Route</th>
                  <th className="px-4 py-2.5 font-semibold">Pickup Stop</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Monthly Fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.studentTransport
                  .filter((st) => st.is_active)
                  .map((st) => {
                    const stu = studentMap.get(st.student_id);
                    const rt = routeMap.get(st.route_id);
                    const sp = stopMap.get(st.stop_id);
                    return (
                      <tr key={st.id}>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#0F294A]">
                            {stu?.full_name || st.student_id}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {stu?.admission_number}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">{rt?.route_name || st.route_id}</td>
                        <td className="px-4 py-2.5">
                          {sp?.stop_name} ({sp?.pickup_time})
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold">
                          ₹{sp?.monthly_fee || 0}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'vehicles' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddVehicle}
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="font-serif text-lg font-bold text-[#0F294A]">Register Vehicle</h3>
            <input
              type="text"
              value={vNumber}
              onChange={(e) => setVNumber(e.target.value)}
              placeholder="Registration e.g. DL-1PC-8421"
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
              required
            />
            <select
              value={vType}
              onChange={(e) => setVType(e.target.value as TransportVehicle['vehicle_type'])}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="School Bus">School Bus</option>
              <option value="Minibus">Minibus</option>
              <option value="Van">Van</option>
            </select>
            <input
              type="number"
              min={8}
              value={vCapacity}
              onChange={(e) => setVCapacity(Number(e.target.value))}
              placeholder="Seating Capacity"
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Insurance Exp</label>
                <input
                  type="date"
                  value={vIns}
                  onChange={(e) => setVIns(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Fitness Exp</label>
                <input
                  type="date"
                  value={vFit}
                  onChange={(e) => setVFit(e.target.value)}
                  className="w-full rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white"
            >
              Add Vehicle
            </button>
          </form>

          <div className="space-y-3 lg:col-span-8">
            {data.transportVehicles.map((v) => {
              const insWarning = v.insurance_expiry <= todayIso || v.fitness_expiry <= todayIso;
              return (
                <div key={v.id} className="rounded-lg border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-base font-bold text-[#0F294A]">
                      {v.vehicle_number}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {v.vehicle_type} • Capacity {v.capacity}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-4 font-mono text-xs text-slate-600">
                    <span>Insurance Exp: {v.insurance_expiry}</span>
                    <span>Fitness Exp: {v.fitness_expiry}</span>
                    <span>Permit Exp: {v.permit_expiry}</span>
                  </div>
                  {insWarning && (
                    <div className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Compliance renewal required!
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'drivers' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddDriver}
            className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4"
          >
            <h3 className="font-serif text-lg font-bold text-[#0F294A]">Register Driver</h3>
            <input
              type="text"
              value={dName}
              onChange={(e) => setDName(e.target.value)}
              placeholder="Driver Full Name"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <input
              type="text"
              value={dPhone}
              onChange={(e) => setDPhone(e.target.value)}
              placeholder="Phone Number"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <input
              type="text"
              value={dLic}
              onChange={(e) => setDLic(e.target.value)}
              placeholder="License Number"
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
              required
            />
            <input
              type="date"
              value={dLicExp}
              onChange={(e) => setDLicExp(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-md bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white"
            >
              Add Driver
            </button>
          </form>

          <div className="space-y-3 lg:col-span-8">
            {data.transportDrivers.map((d) => (
              <div key={d.id} className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0F294A]">{d.full_name}</span>
                  <span className="font-mono text-xs text-slate-600">{d.phone}</span>
                </div>
                <div className="mt-1 font-mono text-xs text-slate-500">
                  License: {d.license_number} • Valid Until {d.license_expiry}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
