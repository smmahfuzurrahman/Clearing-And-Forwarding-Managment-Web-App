// import React, { useState } from 'react';
import './App.css';
import { Route, Routes } from 'react-router-dom';
import Home from './components/Home';
import Navbar from './layout/Navbar';
import PayorderComponent from './components/PayorderComponent';
import ImportComponent from './components/ImportComponent';
import ExportComponent from './components/ExportComponent';
import BhomraComponent from './components/BhomraComponent';
import ShortPositionComponent from './components/ShortPositionComponent';

function App() {
return (
    <div className="App">
      <Navbar />
      <Routes>
        <Route path='/' element={<Home />}></Route>
        <Route path='/home' element={<Home />}></Route>
        <Route path='/payorder' element={<PayorderComponent />}></Route>
        <Route path='/import' element={<ImportComponent />}></Route>
        <Route path='/export' element={<ExportComponent />}></Route>
        <Route path='/bhomra' element={<BhomraComponent />}></Route>
        <Route path='/shortposition' element={<ShortPositionComponent />}></Route>
      </Routes>
    </div>
  );
}

export default App;