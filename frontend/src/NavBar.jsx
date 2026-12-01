

function NavBar({onAddAccountClick, onCategoriesClick, onRulesClick}) {
  

  return (
    <div className="nav-bar">
        <h1>Monthly</h1>
        <div className="nav-buttons">
        <button type="button" className="nav-bar-items" onClick={onCategoriesClick}>Categories</button>
        <button type="button" className="nav-bar-items" onClick={onAddAccountClick}>Add Account</button>
        <button type="button" className="nav-bar-items" onClick={onRulesClick}>Rules</button>
        <div className="profile-picture"><span>LC</span></div>
        </div>
        </div>

  );
}

export default NavBar;