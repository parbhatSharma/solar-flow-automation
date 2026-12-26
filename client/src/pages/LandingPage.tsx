import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BatteryCharging,
  Check,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  FileText,
  Menu,
  Package,
  PanelsTopLeft,
  Sun,
  X,
  UsersRound,
  Zap
} from 'lucide-react';
import './LandingPage.css';

const features = [
  { icon: UsersRound, title: 'Lead Management', text: 'Track customer inquiries, site details, and follow-ups in a dedicated solar CRM pipeline.', href: '#demo-sizing' },
  { icon: FileText, title: 'Professional Proposals', text: 'Generate clear, branded solar quotations with accurate system pricing and specs.', href: '#demo-products' },
  { icon: Package, title: 'Product & Inventory', text: 'Keep panels, inverters, batteries, and mounting hardware organized and quote-ready.', href: '#demo-products' },
  { icon: CircleDollarSign, title: 'Billing & Payments', text: 'Manage quotations, tax invoices, and payment tracking seamlessly in one place.', href: '#how-it-works' },
  { icon: BarChart3, title: 'Reports & Insights', text: 'Gain visibility into pipeline conversion, project progress, and business performance.', href: '#platform' }
];

const workflow = [
  { number: '01', title: 'Capture Leads', text: 'Capture customer inquiries and site requirements directly into your solar workspace.' },
  { number: '02', title: 'Create Proposal', text: 'Bring products, pricing and customer sizing into a clear, professional quotation.' },
  { number: '03', title: 'Manage Project', text: 'Coordinate installation steps, milestones, and team tasks seamlessly.' },
  { number: '04', title: 'Get Paid', text: 'Generate tax invoices, track payments, and close out projects smoothly.' }
];

function Wordmark({ light = false }: { light?: boolean }) {
  return <img className={`bhaskron-wordmark-image${light ? ' bhaskron-wordmark-image-light' : ''}`} src="/assets/bhaskron-logo.png" alt="BHASKRON" />;
}

function SizingScreen() {
  return <div className="demo-window sizing-window">
    <div className="demo-topbar"><span className="demo-dots"><i /><i /><i /></span><span className="demo-address">app.bhaskron.com / solar-sizing</span><img className="demo-topbar-logo" src="/assets/bhaskron-logo.png" alt="BHASKRON" /></div>
    <div className="demo-app">
      <aside className="demo-sidebar">
        <Wordmark />
        <span className="demo-nav-caption">WORKSPACE</span>
        <span className="demo-nav-item"><PanelsTopLeft size={14} /> Dashboard</span>
        <span className="demo-nav-item"><UsersRound size={14} /> Customers</span>
        <span className="demo-nav-item"><FileText size={14} /> Quotations</span>
        <span className="demo-nav-item active"><Sun size={14} /> System sizing</span>
        <span className="demo-nav-item"><Package size={14} /> Products</span>
        <span className="demo-nav-item"><ClipboardList size={14} /> Invoices</span>
        <div className="demo-sidebar-bottom"><span className="demo-avatar">S</span><span>Solar team<small>Workspace</small></span><ChevronDown size={12} /></div>
      </aside>
      <div className="demo-content">
        <div className="demo-content-heading"><span><small>SOLAR TOOLS / DESIGN</small><strong>Solar System Sizing</strong><em>Estimate a rooftop PV system using site and energy inputs.</em></span><span className="demo-status"><i /> Preliminary estimate</span></div>
        <div className="sizing-demo-grid">
          <div className="demo-card sizing-input-card">
            <div className="demo-card-heading"><span className="demo-card-icon"><PanelsTopLeft size={15} /></span><span><b>Site and energy inputs</b><small>Customer and consumption details</small></span></div>
            <div className="demo-field"><label>Customer name</label><span>Enter customer name</span></div>
            <div className="demo-field"><label>Location / city</label><span>Choose a supported city <ChevronDown size={12} /></span></div>
            <div className="demo-fields-two"><div className="demo-field"><label>Monthly electricity bill</label><span>₹ / month</span></div><div className="demo-field"><label>Monthly units</label><span>Units / month</span></div></div>
            <div className="demo-field"><label>Sanctioned load</label><span>kW</span></div>
            <div className="demo-demo-button"><Zap size={13} /> Calculate system size <ArrowRight size={13} /></div>
          </div>
          <div className="demo-card sizing-result-card">
            <div className="result-card-top"><span className="demo-card-icon"><Sun size={15} /></span><span><b>Preliminary sizing</b><small>Ready when inputs are complete</small></span></div>
            <div className="result-empty-visual"><div className="result-sun"><Sun size={22} /></div><div className="result-roof"><i /><i /><i /><i /><i /><i /></div></div>
            <div className="result-data-row"><span><small>Recommended capacity</small><b>System estimate</b></span><span className="result-placeholder">— kW</span></div>
            <div className="result-data-row"><span><small>Annual generation</small><b>Based on location</b></span><span className="result-placeholder">— units</span></div>
            <div className="result-footnote"><Check size={12} /> Review the site before final design</div>
          </div>
        </div>
      </div>
    </div>
  </div>;
}

function CatalogScreen() {
  return <div className="demo-window catalog-window">
    <div className="demo-topbar"><span className="demo-dots"><i /><i /><i /></span><span className="demo-address">app.bhaskron.com / products</span><img className="demo-topbar-logo" src="/assets/bhaskron-logo.png" alt="BHASKRON" /></div>
    <div className="catalog-demo-app">
      <aside className="catalog-mini-sidebar"><Wordmark /><span className="mini-nav-selected"><Package size={14} /> Products</span><span><PanelsTopLeft size={14} /> Dashboard</span><span><UsersRound size={14} /> Customers</span><span><FileText size={14} /> Quotations</span><span><ClipboardList size={14} /> Invoices</span><div className="mini-sidebar-btm"><span className="demo-avatar">S</span></div></aside>
      <div className="catalog-demo-main">
        <div className="catalog-demo-title"><span><small>CATALOG / SOLAR COMPONENTS</small><strong>Products</strong><em>Manage the components and services used across solar projects.</em></span><span className="demo-demo-button"><span>＋</span> Add product</span></div>
        <div className="catalog-stats-row">
          <div><span className="catalog-stat-icon"><Package size={14} /></span><small>Total products</small><b>Product catalog</b></div>
          <div><span className="catalog-stat-icon catalog-stat-green"><Check size={14} /></span><small>Availability</small><b>Active items</b></div>
          <div><span className="catalog-stat-icon catalog-stat-gold"><BarChart3 size={14} /></span><small>Categories</small><b>Solar equipment</b></div>
        </div>
        <div className="catalog-table-card">
          <div className="catalog-table-head"><span><b>Product catalog</b><small>Product details, prices and availability</small></span><span className="catalog-search"><span>⌕</span> Search products</span></div>
          <div className="catalog-table">
            <div className="catalog-table-row catalog-table-labels"><span>PRODUCT</span><span>CATEGORY</span><span>SELLING PRICE</span><span>STATUS</span></div>
            <div className="catalog-table-row"><span className="catalog-product-cell"><i className="catalog-product-icon"><Sun size={13} /></i><b>Solar panel</b></span><span>Solar panels</span><strong>₹ —</strong><span className="catalog-active"><i /> Active</span></div>
            <div className="catalog-table-row"><span className="catalog-product-cell"><i className="catalog-product-icon inverter"><Zap size={13} /></i><b>Solar inverter</b></span><span>Inverters</span><strong>₹ —</strong><span className="catalog-active"><i /> Active</span></div>
            <div className="catalog-table-row"><span className="catalog-product-cell"><i className="catalog-product-icon battery"><BatteryCharging size={13} /></i><b>Mounting structure</b></span><span>Mounting</span><strong>₹ —</strong><span className="catalog-active"><i /> Active</span></div>
          </div>
          <div className="catalog-demo-foot"><span>Product and price details from your workspace</span><span><ArrowUpRight size={12} /> Add to quotation</span></div>
        </div>
      </div>
    </div>
  </div>;
}


function RoiCalculatorSection() {
  const [monthlyBill, setMonthlyBill] = useState(8500);
  const tariffRate = 8.5;
  const estimatedUnits = Math.round(monthlyBill / tariffRate);
  const recommendedKw = Math.max(1, Math.round((estimatedUnits / 120) * 10) / 10);
  const annualGeneration = Math.round(recommendedKw * 1450);
  const annualSavings = Math.round(annualGeneration * tariffRate);
  const systemCost = Math.round(recommendedKw * 55000);
  const paybackYears = Math.round((systemCost / annualSavings) * 10) / 10;
  const co2Offset = Math.round(annualGeneration * 0.82 / 1000 * 10) / 10;

  return <section className="roi-calculator-section bh-reveal" id="calculator">
    <div className="section-intro section-intro-centered">
      <span className="section-eyebrow">INSTANT SOLAR ROI CALCULATOR</span>
      <h2>Estimate your solar potential in seconds.</h2>
      <p>Adjust your average monthly electricity bill to calculate recommended system size, annual savings, and carbon offset.</p>
    </div>
    <div className="roi-calculator-card glass-card">
      <div className="roi-inputs">
        <div className="roi-input-group">
          <label><span>Average monthly electricity bill</span><strong>₹{monthlyBill.toLocaleString('en-IN')}</strong></label>
          <input type="range" min="2000" max="100000" step="1000" value={monthlyBill} onChange={e => setMonthlyBill(Number(e.target.value))} />
          <div className="range-marks"><span>₹2,000</span><span>₹50,000</span><span>₹1,00,000+</span></div>
        </div>
        <div className="roi-quick-buttons">
          {[5000, 12000, 25000, 50000].map(val => <button key={val} type="button" className={monthlyBill === val ? 'active-quick' : ''} onClick={() => setMonthlyBill(val)}>₹{val.toLocaleString('en-IN')}</button>)}
        </div>
      </div>
      <div className="roi-results">
        <div className="roi-result-item"><span className="roi-result-icon"><Sun size={18} /></span><div><small>Recommended Size</small><b>{recommendedKw} kW</b><span>Solar PV System</span></div></div>
        <div className="roi-result-item"><span className="roi-result-icon green"><CircleDollarSign size={18} /></span><div><small>Est. Annual Savings</small><b>₹{annualSavings.toLocaleString('en-IN')}</b><span>Per year saved</span></div></div>
        <div className="roi-result-item"><span className="roi-result-icon blue"><Zap size={18} /></span><div><small>Annual Generation</small><b>{annualGeneration.toLocaleString('en-IN')} kWh</b><span>Clean energy generated</span></div></div>
        <div className="roi-result-item"><span className="roi-result-icon gold"><Check size={18} /></span><div><small>Payback Period</small><b>{paybackYears} Years</b><span>Estimated ROI horizon</span></div></div>
      </div>
      <div className="roi-cta-row">
        <span>🌱 Reduces approx. <b>{co2Offset} tons</b> of CO₂ emissions annually</span>
        <Link to="/schedule-demo" className="button-primary">Get Detailed Proposal <ArrowRight size={15} /></Link>
      </div>
    </div>
  </section>;
}

export function LandingPage() {
  const [activeSection, setActiveSection] = useState('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    document.title = 'BHASKRON — Powering Smarter Solar Businesses.';
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.bh-reveal').forEach(element => observer.observe(element));

    const sectionObserver = new IntersectionObserver(entries => {
      const visible = entries
        .filter(entry => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveSection(visible.target.id);
    }, { rootMargin: '-25% 0px -55% 0px', threshold: [0, 0.1, 0.3, 0.6] });
    document.querySelectorAll('.marketing-page section[id]').forEach(section => sectionObserver.observe(section));

    const updateProgress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0);
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
    return () => {
      observer.disconnect();
      sectionObserver.disconnect();
      window.removeEventListener('scroll', updateProgress);
    };
  }, []);

  return <main className="marketing-page">
    <header className="marketing-nav">
      <a className="marketing-logo" href="#home" aria-label="Bhaskron home"><Wordmark /></a>
      <nav className="marketing-links" aria-label="Main navigation">
        <a className={activeSection === 'platform' ? 'active' : ''} href="#platform">Platform</a>
        <a className={activeSection === 'features' ? 'active' : ''} href="#features">Features</a>
        <a className={activeSection === 'how-it-works' ? 'active' : ''} href="#how-it-works">For Installers</a>
        <a className={activeSection === 'calculator' ? 'active' : ''} href="#calculator">Pricing</a>
        <a className={activeSection === 'features' ? 'active' : ''} href="#features">Resources</a>
        <a className={activeSection === 'about' ? 'active' : ''} href="#about">About</a>
        <a className={activeSection === 'contact' ? 'active' : ''} href="#contact">Contact</a>
      </nav>
      <div className="marketing-nav-actions"><Link className="nav-signin" to="/login">Sign In <ArrowUpRight size={14} /></Link><Link className="nav-demo" to="/schedule-demo">Schedule a Demo <ArrowRight size={15} /></Link></div>
      <button className="mobile-nav-cta" type="button" aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(open => !open)}>{mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}</button>
      {mobileMenuOpen && <nav className="mobile-marketing-menu" aria-label="Mobile navigation">{[['Platform', '#platform'], ['Features', '#features'], ['For Installers', '#how-it-works'], ['Pricing', '#calculator'], ['Resources', '#features'], ['About', '#about'], ['Contact', '#contact']].map(([label, href]) => <a key={href} href={href} onClick={() => setMobileMenuOpen(false)}>{label}<ArrowRight size={14} /></a>)}<Link to="/login" onClick={() => setMobileMenuOpen(false)}>Sign In <ArrowUpRight size={14} /></Link><Link className="mobile-menu-demo" to="/schedule-demo" onClick={() => setMobileMenuOpen(false)}>Schedule a Demo <ArrowRight size={14} /></Link></nav>}
      <span className="marketing-scroll-progress" style={{ width: `${scrollProgress * 100}%` }} aria-hidden="true" />
    </header>

    <section className="marketing-hero" id="home">
      <div className="hero-grid-lines" aria-hidden="true" />
      <div className="hero-glow-effect" aria-hidden="true" />
      <div className="hero-copy">
        <div className="hero-kicker"><span></span> THE SOLAR BUSINESS PLATFORM</div>
        <h1>Run Your Solar Business.<br /><span>In One Brighter Place.</span></h1>
        <p className="hero-description">From customer enquiries and solar system sizing to professional proposals, products and payments — manage your solar business in one connected workspace.</p>
        <div className="hero-actions">
          <Link className="button-primary" to="/schedule-demo">Schedule a Demo <ArrowRight size={17} /></Link>
        </div>
      </div>
    </section>

    <section className="platform-section" id="platform">
      <div className="section-intro bh-reveal"><span className="section-eyebrow">THE BHASKRON PLATFORM</span><h2>From first conversation<br />to a finished proposal.</h2><p>Bring the essential tools of a solar business together, without losing sight of the customer or the work.</p></div>
      <div className="platform-demo-wrap bh-reveal" id="demo-sizing">
        <div className="platform-demo-copy"><span className="demo-index">01 / SYSTEM SIZING</span><h3>Start with the site.<br /><span>Size with context.</span></h3><p>Capture location, consumption and rooftop details in a focused sizing workflow. Use the preliminary estimate to guide the next customer conversation.</p><a href="#how-it-works">See how it fits together <ArrowRight size={15} /></a></div>
        <div className="platform-demo-frame glass-card"><SizingScreen /></div>
      </div>
      <div className="platform-demo-wrap platform-demo-reverse bh-reveal" id="demo-products">
        <div className="platform-demo-copy"><span className="demo-index">02 / PRODUCTS & PRICING</span><h3>Your catalog,<br /><span>ready for the quote.</span></h3><p>Keep solar panels, inverters, mounting and services organized with product and pricing details ready to use in quotations.</p><a href="#features">Explore platform features <ArrowRight size={15} /></a></div>
        <div className="platform-demo-frame catalog-demo-frame glass-card"><CatalogScreen /></div>
      </div>
      <p className="demo-disclaimer">Interface previews are illustrative. Product and price details are managed in each workspace.</p>
    </section>

    <RoiCalculatorSection />

    <section className="features-section" id="features">
      <div className="section-intro section-intro-centered bh-reveal"><span className="section-eyebrow">ONE CONNECTED TOOLKIT</span><h2>Everything that keeps<br />solar work moving.</h2><p>Purpose-built tools for the daily workflows of an Indian solar installation business.</p></div>
      <div className="feature-grid">{features.map(({ icon: Icon, title, text, href }, index) => <a className="feature-card bh-reveal glass-card" href={href} key={title} style={{ transitionDelay: `${index * 55}ms` }}><span className="feature-icon"><Icon size={19} strokeWidth={1.8} /></span><h3>{title}</h3><p>{text}</p><span className="feature-link">Explore <ArrowUpRight size={13} /></span><span className="feature-arrow"><ArrowUpRight size={15} /></span></a>)}</div>
      <div className="feature-bottom"><span className="feature-bottom-icon"><Zap size={16} /></span><span><b>One workspace for your team.</b> Keep customer, product and commercial details connected across the workflow.</span></div>
    </section>

    <section className="workflow-section" id="how-it-works">
      <div className="workflow-heading bh-reveal"><span className="section-eyebrow">A CLEARER WAY TO WORK</span><h2>From customer need<br />to project next step.</h2><p>Make the hand-offs between sizing, proposals and business operations feel connected.</p></div>
      <div className="workflow-steps">{workflow.map((step, index) => <article className="workflow-step bh-reveal" key={step.number} style={{ transitionDelay: `${index * 100}ms` }}><span className="workflow-number">{step.number}</span><div className="workflow-connector"><i /><i /><i /></div><h3>{step.title}</h3><p>{step.text}</p></article>)}</div>
    </section>

    <section className="about-section" id="about">
      <div className="about-visual bh-reveal"><div className="about-sun"><Sun size={23} /></div><div className="about-panel-grid"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div><div className="about-visual-label"><span><span /> BHASKRON PLATFORM</span><b>Built for solar work.</b></div></div>
      <div className="about-copy bh-reveal"><span className="section-eyebrow">ABOUT BHASKRON</span><h2>Technology for the people building a solar-powered future.</h2><p>Bhaskron is an all-in-one platform for Indian solar installers. It brings customer management, system sizing, products, proposals, quotations and invoices into a shared operational workspace.</p><p>We focus on making everyday solar business workflows more visible, structured and easier to move forward.</p><a href="#contact">Let’s talk about your workflow <ArrowRight size={15} /></a></div>
    </section>

    <section className="contact-section" id="contact">
      <div className="contact-inner bh-reveal"><div className="contact-icon"><UsersRound size={21} /></div><div><span className="section-eyebrow">CONTACT US</span><h2>Let’s talk solar operations.</h2><p>See how Bhaskron could fit the way your team works. Request a demo conversation with our team.</p></div><Link className="contact-button" to="/schedule-demo">Schedule a Demo <ArrowRight size={16} /></Link></div>
    </section>

    <section className="final-cta">
      <div className="final-cta-pattern" aria-hidden="true" /><span className="section-eyebrow">MAKE SPACE FOR THE WORK AHEAD</span><h2>Your solar business,<br />moving in sync.</h2><p>Bring your team's solar workflows into one clear view.</p><Link className="button-primary button-primary-light" to="/schedule-demo">Schedule a Demo <ArrowRight size={16} /></Link><span className="final-cta-note">Already have an account? <Link to="/login">Sign in <ArrowUpRight size={13} /></Link></span>
    </section>

    <footer className="marketing-footer">
      <div className="footer-main"><div className="footer-brand"><a className="marketing-logo" href="#home"><Wordmark light /></a><p>Powering Smarter Solar Businesses.</p><span>All-in-one software for Indian solar installers.</span></div><div className="footer-nav"><div><b>Explore</b><a href="#platform">Platform</a><a href="#features">Features</a><a href="#how-it-works">How it works</a></div><div><b>Bhaskron</b><a href="#about">About us</a><a href="#contact">Contact</a><Link to="/login">Sign in</Link></div><div><b>Get started</b><Link to="/schedule-demo">Schedule a demo <ArrowUpRight size={13} /></Link></div></div></div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} BHASKRON</span><span>Powering Smarter Solar Businesses.</span><a href="#home">Back to top ↑</a></div>
    </footer>
  </main>;
}
