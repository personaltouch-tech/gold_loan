import { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [todayGoldRate, setTodayGoldRate] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // sessionStorage automatically wipes when the browser/tab is closed
    const savedUser = sessionStorage.getItem("username");
    const savedRate = sessionStorage.getItem("today_gold_rate");
    if (savedUser && savedRate) {
      setUser(savedUser);
      setTodayGoldRate(savedRate);
    }
    setLoading(false);
  }, []);

  const login = (data) => {
    setUser(data.username);
    setTodayGoldRate(data.today_gold_rate);

    // Store in sessionStorage instead of localStorage
    sessionStorage.setItem("username", data.username);
    sessionStorage.setItem("today_gold_rate", data.today_gold_rate);
  };

  const logout = () => {
    setUser(null);
    setTodayGoldRate(null);
    sessionStorage.clear();
  };

  return (
    <AuthContext.Provider value={{ user, todayGoldRate, login, logout, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);