import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Extras from './pages/Extras';
import TourProgram from './pages/TourProgram';
import CallPlan from './pages/CallPlan';
import LeaveRequest from './pages/LeaveRequest';
import GeoFencing from './pages/GeoFencing';
import Expense from './pages/Expense';
import Backlog from './pages/Backlog';
import Settings from './pages/Settings';
import PerformanceMenu from './pages/PerformanceMenu';
import AdminMenu from './pages/AdminMenu';
import ManageCompanyProfile from './pages/ManageCompanyProfile';
import LinkedInDesk from './pages/LinkedInDesk';

import UserPerformanceAnalysis from './pages/UserPerformanceAnalysis';
import Utilities from './pages/Utilities';
import CallReport from './pages/CallReport';
import Hierarchy from './pages/Hierarchy';
import TodaysActivity from './pages/TodaysActivity';
import ConsolidatedActivity from './pages/ConsolidatedActivity';
import EDetailing from './pages/EDetailing';
import PrimarySales from './pages/PrimarySales';
import AllPrimarySales from './pages/AllPrimarySales';
import SecondarySales from './pages/SecondarySales';
import AllSecondarySales from './pages/AllSecondarySales';
import Attendance from './pages/Attendance';
import Workspace from './pages/Workspace';
import CRM from './pages/CRM';
import ProfitAnalysis from './pages/ProfitAnalysis';
import CostCenterManagement from './pages/CostCenterManagement';
import ProfitCenterManagement from './pages/ProfitCenterManagement';
import SampleManagement from './pages/SampleManagement';
import ManageLocations from './pages/ManageLocations';
import ManageUsers from './pages/ManageUsers';
import ManageProducts from './pages/ManageProducts';
import ManageAllowances from './pages/ManageAllowances';
import ManageLeave from './pages/ManageLeave';
import ManageDCS from './pages/ManageDCS';
import Approvals from './pages/Approvals';
import ListsLayout from './pages/ListsLayout';
import DoctorsListReport from './pages/DoctorsListReport';
import ChemistsListReport from './pages/ChemistsListReport';
import StockistsListReport from './pages/StockistsListReport';
import LocationsListReport from './pages/LocationsListReport';
import ProductsListReport from './pages/ProductsListReport';
import GeoFencingListReport from './pages/GeoFencingListReport';
import GiftsListReport from './pages/GiftsListReport';
import RoutesListReport from './pages/RoutesListReport';
import MissedReports from './pages/MissedReports';
import PrimarySalesReports from './pages/PrimarySalesReports';
import SecondarySalesReports from './pages/SecondarySalesReports';
import GeoLocationAnalysisReport from './pages/GeoLocationAnalysisReport';
import OfficeGeoPresenceReport from './pages/OfficeGeoPresenceReport';
import SalesInsights from './pages/SalesInsights';
import CallPlanListReport from './pages/CallPlanListReport';



function App() {
  return (
    <BrowserRouter basename="/xla">
      <Routes>
        <Route path="/login" element={<Login />} />
        
        <Route path="/" element={<Layout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="admin" element={<AdminMenu />} />
          <Route path="admin/locations" element={<ManageLocations />} />
          <Route path="admin/users" element={<ManageUsers />} />
          <Route path="admin/user-performance-analysis" element={<UserPerformanceAnalysis />} />
          <Route path="admin/products" element={<ManageProducts />} />
          <Route path="admin/leave" element={<ManageLeave />} />
          <Route path="admin/expenses" element={<ManageAllowances />} />
          <Route path="admin/dcs" element={<ManageDCS />} />
          <Route path="admin/company-profile" element={<ManageCompanyProfile />} />
          <Route path="admin/linkedin-desk" element={<LinkedInDesk />} />
          <Route path="admin/approvals" element={<Approvals />} />

          <Route path="utilities" element={<Utilities />} />
          <Route path="utilities/lists" element={<ListsLayout />}>
            <Route index element={<Navigate to="doctors" replace />} />
            <Route path="doctors" element={<DoctorsListReport />} />
            <Route path="chemists" element={<ChemistsListReport />} />
            <Route path="stockists" element={<StockistsListReport />} />
            <Route path="call-plans" element={<CallPlanListReport />} />
            <Route path="locations" element={<LocationsListReport />} />
            <Route path="products" element={<ProductsListReport />} />
            <Route path="geo-fencing" element={<GeoFencingListReport />} />
            <Route path="gifts" element={<GiftsListReport />} />
            <Route path="routes" element={<RoutesListReport />} />
          </Route>
          
          <Route path="reports/missed-reports" element={<MissedReports />} />
          <Route path="reports/primary-sales" element={<PrimarySalesReports />} />
          <Route path="reports/secondary-sales" element={<SecondarySalesReports />} />
          <Route path="reports/geo-location-analysis" element={<GeoLocationAnalysisReport />} />
          <Route path="reports/office-geo-analysis" element={<OfficeGeoPresenceReport />} />
          <Route path="reports/sales-insights" element={<SalesInsights />} />
          <Route path="utilities/sales-insights" element={<SalesInsights />} />
          <Route path="report" element={<CallReport />} />
          
          <Route path="extras" element={<Extras />} />
          <Route path="extras/tour-program" element={<TourProgram />} />
          <Route path="extras/call-plan" element={<CallPlan />} />
          <Route path="extras/leave" element={<LeaveRequest />} />
          <Route path="extras/geo-fencing" element={<GeoFencing />} />
          <Route path="extras/expense" element={<Expense />} />
          <Route path="extras/backlog" element={<Backlog />} />
          <Route path="extras/settings" element={<Settings />} />
          <Route path="extras/performance" element={<PerformanceMenu />} />
          <Route path="extras/e-detailing" element={<EDetailing />} />
          <Route path="extras/attendance" element={<Attendance />} />
          <Route path="extras/workspace" element={<Workspace />} />
          <Route path="extras/reminders" element={<Workspace />} />
          <Route path="extras/crm" element={<CRM />} />
          <Route path="extras/profit" element={<ProfitAnalysis />} />
          <Route path="extras/profit/cost-center" element={<CostCenterManagement />} />
          <Route path="extras/profit/profit-center" element={<ProfitCenterManagement />} />
          <Route path="extras/profit/profit-center/:tab" element={<ProfitCenterManagement />} />
          <Route path="extras/profit/cost-center/:tab" element={<CostCenterManagement />} />
          <Route path="extras/samples" element={<SampleManagement />} />
          <Route path="extras/gifts" element={<Navigate to="/extras/samples" replace />} />
          
          <Route path="extras/primary-sales" element={<PrimarySales />} />
          <Route path="extras/primary-sales/edit/:id" element={<PrimarySales />} />
          <Route path="extras/primary-sales/all" element={<AllPrimarySales />} />
          <Route path="extras/secondary" element={<SecondarySales />} />
          <Route path="extras/secondary/all" element={<AllSecondarySales />} />
          <Route path="extras/secondary/edit/:id" element={<SecondarySales />} />

          <Route path="hierarchy" element={<Hierarchy />} />
          <Route path="todays-activity" element={<TodaysActivity />} />
          <Route path="consolidated-activity" element={<ConsolidatedActivity />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
