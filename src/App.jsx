import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import AppPage from './pages/AppPage.jsx';
import Adapter from './pages/Adapter.jsx';
import Compatibility from './pages/Compatibility.jsx';
import Guide from './pages/Guide.jsx';
import Obd2 from './pages/Obd2.jsx';
import Support from './pages/Support.jsx';
import About from './pages/About.jsx';
import Privacy from './pages/Privacy.jsx';
import Review from './pages/Review.jsx';
import Checkout from './pages/Checkout.jsx';
import OrderStatus from './pages/OrderStatus.jsx';
import Lost from './pages/Lost.jsx';

// The same pages in each language: English at /, Bahasa Malaysia under /ms.
const pages = () => (
  <>
    <Route index element={<Home />} />
    <Route path="app" element={<AppPage />} />
    <Route path="adapter" element={<Adapter />} />
    <Route path="compatibility" element={<Compatibility />} />
    <Route path="guide" element={<Guide />} />
    <Route path="obd2" element={<Obd2 />} />
    <Route path="support" element={<Support />} />
    <Route path="about" element={<About />} />
    <Route path="privacy" element={<Privacy />} />
    <Route path="beta-review" element={<Review />} />
    <Route path="order" element={<Checkout />} />
    <Route path="order/:ref" element={<OrderStatus />} />
    <Route path="*" element={<Lost />} />
  </>
);

export default function App() {
  return (
    <Routes>
      <Route path="/ms" element={<Layout lang="ms" />}>{pages()}</Route>
      <Route path="/" element={<Layout lang="en" />}>{pages()}</Route>
    </Routes>
  );
}
