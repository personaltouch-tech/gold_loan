import { dataCache } from "../service/dataCache";
import { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [todayGoldRate, setTodayGoldRate] = useState(null);
  const [todaySilverRate, setTodaySilverRate] = useState(null);
  const [simulationDate, setSimulationDate] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // sessionStorage automatically wipes when the browser/tab is closed
    const savedUser = sessionStorage.getItem("username");
    const savedRate = sessionStorage.getItem("today_gold_rate");
    const savedSilverRate = sessionStorage.getItem("today_silver_rate");
    const savedDate = sessionStorage.getItem("simulation_date");
    if (savedUser && savedRate) {
      setUser(savedUser);
      setTodayGoldRate(savedRate);
      setTodaySilverRate(savedSilverRate);
      setSimulationDate(savedDate || "");
    }
    setLoading(false);
  }, []);

  const login = (data) => {
    setUser(data.username);
    setTodayGoldRate(data.today_gold_rate);
    setTodaySilverRate(data.today_silver_rate);
    setSimulationDate(data.simulation_date || "");

    // Store in sessionStorage instead of localStorage
    sessionStorage.setItem("username", data.username);
    sessionStorage.setItem("today_gold_rate", data.today_gold_rate);
    sessionStorage.setItem("today_silver_rate", data.today_silver_rate);
    sessionStorage.setItem("simulation_date", data.simulation_date || "");
    sessionStorage.setItem("dashboard_unlocked", "true");
  };

  const logout = () => {
    setUser(null);
    setTodayGoldRate(null);
    setTodaySilverRate(null);
    setSimulationDate(null);
    sessionStorage.clear();
  };

  const updateAuthRates = (rates) => {
    if (rates.today_gold_rate !== undefined && rates.today_gold_rate !== null) {
      setTodayGoldRate(rates.today_gold_rate);
      sessionStorage.setItem("today_gold_rate", rates.today_gold_rate);
    }
    if (rates.today_silver_rate !== undefined && rates.today_silver_rate !== null) {
      setTodaySilverRate(rates.today_silver_rate);
      sessionStorage.setItem("today_silver_rate", rates.today_silver_rate);
    }
    if (rates.simulation_date !== undefined && rates.simulation_date !== null) {
      setSimulationDate(rates.simulation_date);
      sessionStorage.setItem("simulation_date", rates.simulation_date);
    }
    dataCache.invalidate();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        todayGoldRate,
        todaySilverRate,
        simulationDate,
        login,
        logout,
        updateAuthRates,
        loading,
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);