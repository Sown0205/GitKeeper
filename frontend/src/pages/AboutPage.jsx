import AppPage from "@/components/layout/AppPage";
import AboutContent from "@/components/common/AboutContent";

const AboutPage = ({ user, onLogout }) => (
  <AppPage user={user} onLogout={onLogout}>
    <AboutContent />
  </AppPage>
);

export default AboutPage;
